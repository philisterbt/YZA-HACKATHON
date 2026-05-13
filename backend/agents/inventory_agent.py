from openai import OpenAI
import os
from dotenv import load_dotenv

load_dotenv()

FAL_KEY = os.getenv("OPENROUTER_API_KEY", "dummy_key")
OPENROUTER_BASE_URL = "https://fal.run/openrouter/router/openai/v1"
MODEL_NAME = "google/gemini-2.5-flash"

client = OpenAI(
    base_url=OPENROUTER_BASE_URL,
    api_key="not-needed",
    default_headers={
        "Authorization": f"Key {FAL_KEY}"
    }
)

def draft_restock_email(product_name: str, current_stock: int, suggested_order: int, supplier_email: str) -> str:
    prompt = f"""
    Sen KOBAI altyapısını kullanan bu işletmenin yapay zeka destekli stok yöneticisisin. Aşağıdaki bilgilere göre tedarikçiye profesyonel, kısa ve net bir sipariş e-postası taslağı hazırla:
    - Tedarikçi E-postası: {supplier_email}
    - Ürün Adı: {product_name}
    - Mevcut Stok: {current_stock}
    - Sipariş Edilecek Miktar: {suggested_order}
    
    Taslak, doğrudan e-posta gövdesi olmalı (Konu satırını "Konu:" ile belirt). Başka açıklama ekleme.
    """
    
    try:
        response = client.chat.completions.create(
            model=MODEL_NAME,
            messages=[{"role": "user", "content": prompt}]
        )
        return response.choices[0].message.content.strip()
    except Exception as e:
        print(f"Error calling LLM for inventory: {e}")
        return f"Taslak oluşturulamadı. (Hata: {e})"
