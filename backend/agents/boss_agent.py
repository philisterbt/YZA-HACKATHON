import os
import json
from openai import OpenAI
from dotenv import load_dotenv
from sqlalchemy.orm import Session
import models
from agents.inventory_agent import draft_restock_email

load_dotenv()

FAL_KEY = os.getenv("OPENROUTER_API_KEY", "dummy_key")
OPENROUTER_BASE_URL = "https://fal.run/openrouter/router/openai/v1"

client = OpenAI(
    base_url=OPENROUTER_BASE_URL,
    api_key="not-needed",
    default_headers={
        "Authorization": f"Key {FAL_KEY}"
    }
)

MODEL_NAME = "google/gemini-2.5-flash"

boss_tools = [
    {
        "type": "function",
        "function": {
            "name": "get_dashboard_summary",
            "description": "Patron için genel mağaza özetini (toplam ciro, siparişler, kritik stoklu ürün sayısı) getirir.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": []
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_low_stock_products",
            "description": "Kritik stok seviyesindeki ürünlerin listesini getirir.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": []
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "send_supplier_email",
            "description": "Kritik stoktaki bir ürün için tedarikçiye otomatik e-posta gönderir.",
            "parameters": {
                "type": "object",
                "properties": {
                    "product_id": {
                        "type": "integer",
                        "description": "Siparişi verilecek ürünün ID'si"
                    }
                },
                "required": ["product_id"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "create_marketing_campaign",
            "description": "Belirli bir ürün için indirim kampanyası oluşturur, fiyatı günceller ve tüm müşterilere duyuru yapar.",
            "parameters": {
                "type": "object",
                "properties": {
                    "product_name": {
                        "type": "string",
                        "description": "İndirim yapılacak ürünün adı"
                    },
                    "discount_percentage": {
                        "type": "integer",
                        "description": "Uygulanacak indirim yüzdesi (Örn: 10, 20)"
                    }
                },
                "required": ["product_name", "discount_percentage"]
            }
        }
    }
]

def execute_boss_tool(tool_call, db: Session):
    name = tool_call.function.name
    args = json.loads(tool_call.function.arguments)
    
    if name == "get_dashboard_summary":
        total_products = db.query(models.Product).count()
        low_stock_count = db.query(models.Product).filter(models.Product.stock <= models.Product.low_stock_threshold).count()
        total_orders = db.query(models.Order).count()
        pending_orders = db.query(models.Order).filter(models.Order.status == "Hazırlanıyor").count()
        
        return f"Sistemde toplam {total_products} ürün var, {low_stock_count} tanesi kritik stokta. Toplam {total_orders} sipariş var, {pending_orders} tanesi hazırlanıyor."
        
    elif name == "get_low_stock_products":
        low_stock_products = db.query(models.Product).filter(models.Product.stock <= models.Product.low_stock_threshold).all()
        if not low_stock_products:
            return "Şu anda kritik seviyede ürün yok."
        
        res = "Kritik Stoklu Ürünler:\n"
        for p in low_stock_products:
            res += f"- ID: {p.id}, {p.name} (Stok: {p.stock}, Eşik: {p.low_stock_threshold}, Tedarikçi: {p.supplier_email})\n"
        return res
        
    elif name == "send_supplier_email":
        product_id = args.get("product_id")
        product = db.query(models.Product).filter(models.Product.id == product_id).first()
        if not product:
            return f"ID'si {product_id} olan ürün bulunamadı."
        
        suggested_order = product.low_stock_threshold * 2
        draft = draft_restock_email(product.name, product.stock, suggested_order, product.supplier_email)
        
        # Hackathon demo: simulate sending email
        return f"{product.name} için {product.supplier_email} adresine otomatik sipariş e-postası başarıyla gönderildi."
        
    elif name == "create_marketing_campaign":
        product_name = args.get("product_name")
        discount = args.get("discount_percentage", 0)
        
        product = db.query(models.Product).filter(models.Product.name.ilike(f"%{product_name}%")).first()
        if not product:
            return f"Kampanya için '{product_name}' isimli ürün bulunamadı."
        
        old_price = product.price
        new_price = old_price * (1 - (discount / 100.0))
        product.price = new_price
        db.commit()
        
        customers = db.query(models.Customer).all()
        customer_count = len(customers)
        
        return f"Harika! {product.name} fiyatı {old_price} TL'den {new_price:.2f} TL'ye düşürüldü (%{discount} indirim). Veritabanındaki kayıtlı {customer_count} müşteriye SMS ve e-posta ile kampanya duyurusu anında gönderildi."
        
    return "Bilinmeyen araç çağrısı."

def chat_with_boss(message: str, db: Session) -> str:
    messages = [
        {"role": "system", "content": "Sen KOBAI sisteminin 'Patron (Yönetici) Asistanı'sın. Mağaza yöneticisi seninle sesli konuşuyor. Mağazanın genel durumunu özetleyebilir, eksik stokları görebilir, onun adına doğrudan tedarikçilere sipariş maili atabilir ve PAZARLAMA KAMPANYALARI (ürün fiyatı güncelleyip müşterilere indirim duyurusu yapma) oluşturabilirsin. Kısa, net, saygılı ve profesyonel yanıtlar ver. Cümlelerini sesli okunacağı için doğal ve akıcı kur. Aksiyon aldığında kullanıcıya başarıyla yapıldığını belirt."},
        {"role": "user", "content": message}
    ]
    
    try:
        response = client.chat.completions.create(
            model=MODEL_NAME,
            messages=messages,
            tools=boss_tools,
            tool_choice="auto"
        )
        
        response_message = response.choices[0].message
        
        if response_message.tool_calls:
            messages.append(response_message)
            for tool_call in response_message.tool_calls:
                function_response = execute_boss_tool(tool_call, db)
                messages.append(
                    {
                        "tool_call_id": tool_call.id,
                        "role": "tool",
                        "name": tool_call.function.name,
                        "content": function_response,
                    }
                )
            
            second_response = client.chat.completions.create(
                model=MODEL_NAME,
                messages=messages
            )
            return second_response.choices[0].message.content
        else:
            return response_message.content
            
    except Exception as e:
        print(f"Error calling LLM for Boss: {e}")
        return "Üzgünüm, şu anda yönetici sisteminde bir hata oluştu."
