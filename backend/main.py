from fastapi import FastAPI, Depends, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List
import fal_client
import base64
import os
import io
import pypdf
import json
import datetime
import uuid
from fpdf import FPDF
from fastapi.responses import FileResponse
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()
os.environ["FAL_KEY"] = os.getenv("OPENROUTER_API_KEY", "")
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List

import models, schemas
from database import engine, get_db
from agents.customer_agent import chat_with_customer
from agents.inventory_agent import draft_restock_email
from agents.boss_agent import chat_with_boss

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="YZA Hackathon API")

# Allow React Frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict this
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Seed Database
@app.on_event("startup")
def startup_event():
    db = next(get_db())
    if not db.query(models.Product).first():
        p1 = models.Product(name="MacBook Pro M3", description="Apple Silicon, 16GB RAM", price=65000.0, stock=15, low_stock_threshold=5, supplier_email="b2b@apple.com")
        p2 = models.Product(name="AirPods Pro 2", description="Gürültü Engelleme", price=8500.0, stock=3, low_stock_threshold=10, supplier_email="b2b@apple.com")
        c1 = models.Customer(name="Ahmet Yılmaz", phone="5551234567", email="ahmet@example.com")
        
        db.add_all([p1, p2, c1])
        db.commit()
        
        o1 = models.Order(customer_id=c1.id, product_id=p1.id, quantity=1, total_price=65000.0, status="Kargoya Verildi", cargo_tracking_number="YURT123456")
        o2 = models.Order(customer_id=c1.id, product_id=p2.id, quantity=2, total_price=17000.0, status="Hazırlanıyor")
        
        r1 = models.FinanceReport(title="Q1 2026 Finansal Özeti", content="Bu çeyrekte şirketimiz teknoloji kategorisinde rekor kırdı. Özellikle Apple ürünleri satışında büyük ivme yakaladık.\n\nStratejik Öneri:\n- Düşük stoklu AirPods serisi için tedarikçilerle acil anlaşmalar yenilenmeli.\n- Kar marjı yüksek ürünler için kampanya asistanı kullanılmalı.")
        
        db.add_all([o1, o2, r1])
        db.commit()

@app.get("/products/", response_model=List[schemas.Product])
def read_products(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return db.query(models.Product).offset(skip).limit(limit).all()

@app.post("/products/", response_model=schemas.Product)
def create_product(product: schemas.ProductCreate, db: Session = Depends(get_db)):
    db_product = models.Product(**product.model_dump())
    db.add(db_product)
    db.commit()
    db.refresh(db_product)
    return db_product

@app.delete("/products/{product_id}")
def delete_product(product_id: int, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    db.delete(product)
    db.commit()
    return {"ok": True}

@app.put("/products/{product_id}/stock", response_model=schemas.Product)
def update_product_stock(product_id: int, stock_update: schemas.ProductStockUpdate, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    product.stock = stock_update.stock
    db.commit()
    db.refresh(product)
    return product

@app.get("/orders/", response_model=List[schemas.Order])
def read_orders(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return db.query(models.Order).offset(skip).limit(limit).all()

@app.post("/chat/", response_model=schemas.ChatResponse)
def chat_endpoint(req: schemas.ChatRequest, db: Session = Depends(get_db)):
    reply = chat_with_customer(req.message, db)
    return {"reply": reply}

@app.post("/boss-chat/", response_model=schemas.ChatResponse)
def boss_chat_endpoint(req: schemas.ChatRequest, db: Session = Depends(get_db)):
    reply = chat_with_boss(req.message, db)
    return {"reply": reply}

@app.post("/voice/transcribe/")
async def transcribe_audio(audio: UploadFile = File(...)):
    try:
        file_bytes = await audio.read()
        mime_type = audio.content_type or "audio/webm"
        uploaded_url = fal_client.upload(file_bytes, mime_type)
        
        whisper_res = fal_client.subscribe(
            "fal-ai/wizper",
            arguments={
                "audio_url": uploaded_url,
                "task": "transcribe",
                "language": "tr"
            }
        )
        return {"text": whisper_res.get("text", "")}
    except Exception as e:
        print("Transcribe error:", e)
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/voice/tts/")
def generate_tts(req: schemas.ChatRequest):
    try:
        tts_res = fal_client.subscribe(
            "fal-ai/gemini-3.1-flash-tts",
            arguments={"prompt": req.message}
        )
        
        audio_data = tts_res.get("audio", {})
        if isinstance(audio_data, dict):
            audio_url = audio_data.get("url", "")
        else:
            audio_url = tts_res.get("audio_url", audio_data)
            
        return {"audio_url": audio_url}
    except Exception as e:
        print("TTS error:", e)
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/upload-inventory-pdf/")
async def upload_inventory_pdf(file: UploadFile = File(...), db: Session = Depends(get_db)):
    try:
        content = await file.read()
        pdf_reader = pypdf.PdfReader(io.BytesIO(content))
        text = ""
        for page in pdf_reader.pages:
            extracted = page.extract_text()
            if extracted:
                text += extracted + "\n"
                
        prompt = f"""Aşağıdaki metin bir stok/envanter PDF'inden alınmıştır. 
Lütfen bu metindeki ürünleri çıkar ve SADECE geçerli bir JSON array formatında döndür. Markdown backtick (```json ... ```) kullanma, sadece ham JSON array'i ver.
Her ürün objesi şu alanları içermeli:
- name (string)
- description (string)
- price (float)
- stock (integer)
- low_stock_threshold (integer, yoksa 10 yap)
- supplier_email (string, yoksa 'tedarik@example.com' yap)

PDF Metni:
{text}
"""
        client = OpenAI(
            base_url="https://fal.run/openrouter/router/openai/v1",
            api_key="not-needed",
            default_headers={"Authorization": f"Key {os.getenv('OPENROUTER_API_KEY')}"}
        )
        response = client.chat.completions.create(
            model="google/gemini-2.5-flash",
            messages=[{"role": "user", "content": prompt}]
        )
        
        reply = response.choices[0].message.content.strip()
        if reply.startswith("```json"):
            reply = reply[7:-3].strip()
        elif reply.startswith("```"):
            reply = reply[3:-3].strip()
            
        products = json.loads(reply)
        
        added_count = 0
        for p in products:
            new_product = models.Product(
                name=p.get("name"),
                description=p.get("description", "Genel Ürün"),
                price=float(p.get("price", 0.0)),
                stock=int(p.get("stock", 0)),
                low_stock_threshold=int(p.get("low_stock_threshold", 10)),
                supplier_email=p.get("supplier_email", "tedarik@example.com")
            )
            db.add(new_product)
            added_count += 1
            
        db.commit()
        return {"message": f"{added_count} ürün başarıyla eklendi."}
    except Exception as e:
        print("PDF upload error:", e)
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/inventory/draft-restock/{product_id}")
def generate_restock_draft(product_id: int, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
        
    suggested_order = product.low_stock_threshold * 2 # Örnek strateji: Eşik değerinin 2 katı sipariş ver
    draft = draft_restock_email(product.name, product.stock, suggested_order, product.supplier_email)
    
    return {"product_id": product.id, "draft": draft}

@app.get("/finance/reports/", response_model=List[schemas.FinanceReport])
def get_finance_reports(db: Session = Depends(get_db)):
    return db.query(models.FinanceReport).order_by(models.FinanceReport.created_at.desc()).all()

@app.post("/finance/generate-report/", response_model=schemas.FinanceReport)
def generate_finance_report(db: Session = Depends(get_db)):
    total_products = db.query(models.Product).count()
    low_stock = db.query(models.Product).filter(models.Product.stock <= models.Product.low_stock_threshold).count()
    total_orders = db.query(models.Order).count()
    revenue = sum([o.total_price for o in db.query(models.Order).all()])
    
    prompt = f"""Sen üst düzey bir finansal analistsin. Şirketin güncel verilerine bakarak profesyonel bir finans ve durum değerlendirme raporu yaz.
Rapor başlığıyla başla, maddeler halinde özetle ve gelecek için stratejik bir öneri sun.
Veriler:
- Toplam Ürün Çeşidi: {total_products}
- Kritik Stoktaki Ürün Sayısı: {low_stock}
- Toplam Sipariş Sayısı: {total_orders}
- Toplam Gelir: {revenue} TL
"""
    client = OpenAI(
        base_url="https://fal.run/openrouter/router/openai/v1",
        api_key="not-needed",
        default_headers={"Authorization": f"Key {os.getenv('OPENROUTER_API_KEY')}"}
    )
    response = client.chat.completions.create(
        model="google/gemini-2.5-flash",
        messages=[{"role": "user", "content": prompt}]
    )
    content = response.choices[0].message.content.strip()
    title = f"Finansal Rapor - {datetime.datetime.now().strftime('%d.%m.%Y %H:%M')}"
    
    report = models.FinanceReport(title=title, content=content)
    db.add(report)
    db.commit()
    db.refresh(report)
    return report

@app.get("/finance/download/{report_id}")
def download_finance_report(report_id: int, db: Session = Depends(get_db)):
    report = db.query(models.FinanceReport).filter(models.FinanceReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
        
    pdf = FPDF()
    pdf.add_page()
    
    font_path = "C:\\Windows\\Fonts\\arial.ttf"
    if os.path.exists(font_path):
        pdf.add_font("Arial", "", font_path, uni=True)
        pdf.set_font("Arial", size=12)
    else:
        pdf.set_font("Helvetica", size=12)
        
    pdf.cell(200, 10, txt=report.title.encode('latin-1', 'replace').decode('latin-1'), ln=True, align="C")
    pdf.ln(10)
    
    clean_text = report.content.replace("**", "").replace("*", "-")
    
    # encode decode trick to avoid fpdf errors if Arial is not loaded properly
    if os.path.exists(font_path):
        pdf.multi_cell(0, 10, txt=clean_text)
    else:
        pdf.multi_cell(0, 10, txt=clean_text.encode('latin-1', 'replace').decode('latin-1'))
    
    filename = f"rapor_{report.id}_{uuid.uuid4().hex[:6]}.pdf"
    filepath = os.path.join(os.getcwd(), filename)
    pdf.output(filepath)
    
    return FileResponse(path=filepath, filename=f"Finans_Raporu_{report.id}.pdf", media_type="application/pdf")

@app.delete("/finance/reports/{report_id}")
def delete_finance_report(report_id: int, db: Session = Depends(get_db)):
    report = db.query(models.FinanceReport).filter(models.FinanceReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    db.delete(report)
    db.commit()
    return {"ok": True}
