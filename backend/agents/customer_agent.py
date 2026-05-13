import os
import json
from openai import OpenAI
from dotenv import load_dotenv
from sqlalchemy.orm import Session
import models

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

# Tool Definitions
tools = [
    {
        "type": "function",
        "function": {
            "name": "get_order_status",
            "description": "Get the status of a specific order by order ID.",
            "parameters": {
                "type": "object",
                "properties": {
                    "order_id": {
                        "type": "integer",
                        "description": "The ID of the order to check."
                    }
                },
                "required": ["order_id"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_product_stock",
            "description": "Get the stock amount for a specific product by name.",
            "parameters": {
                "type": "object",
                "properties": {
                    "product_name": {
                        "type": "string",
                        "description": "The name of the product to check stock for."
                    }
                },
                "required": ["product_name"]
            }
        }
    }
]

def execute_tool_call(tool_call, db: Session):
    name = tool_call.function.name
    args = json.loads(tool_call.function.arguments)
    
    if name == "get_order_status":
        order_id = args.get("order_id")
        order = db.query(models.Order).filter(models.Order.id == order_id).first()
        if order:
            product = db.query(models.Product).filter(models.Product.id == order.product_id).first()
            product_name = product.name if product else "Bilinmeyen Ürün"
            return f"Sipariş #{order.id} ({product_name}) durumu: {order.status}. Kargo Takip No: {order.cargo_tracking_number or 'Henüz Yok'}."
        return f"{order_id} numaralı sipariş bulunamadı."
        
    elif name == "get_product_stock":
        product_name = args.get("product_name")
        # Basit benzerlik araması
        product = db.query(models.Product).filter(models.Product.name.ilike(f"%{product_name}%")).first()
        if product:
            return f"{product.name} ürününden stoklarımızda {product.stock} adet bulunmaktadır."
        return f"{product_name} isimli ürün stoklarımızda bulunmamaktadır."
        
    return "Bilinmeyen araç çağrısı."

def chat_with_customer(message: str, db: Session) -> str:
    messages = [
        {"role": "system", "content": "Sen KOBAI sistemini kullanan bir işletme için çalışan yardımsever bir müşteri hizmetleri asistanısın. Müşterilerin sipariş durumlarını ve ürün stoklarını kontrol edebilirsin. Lütfen her zaman kibar ve çözüm odaklı ol. Araçları (tools) sadece gerektiğinde kullan."},
        {"role": "user", "content": message}
    ]
    
    try:
        response = client.chat.completions.create(
            model=MODEL_NAME,
            messages=messages,
            tools=tools,
            tool_choice="auto"
        )
        
        response_message = response.choices[0].message
        
        if response_message.tool_calls:
            messages.append(response_message)
            for tool_call in response_message.tool_calls:
                function_response = execute_tool_call(tool_call, db)
                messages.append(
                    {
                        "tool_call_id": tool_call.id,
                        "role": "tool",
                        "name": tool_call.function.name,
                        "content": function_response,
                    }
                )
            
            # İkinci çağrı (Sonucu kullanıcıya iletmek için)
            second_response = client.chat.completions.create(
                model=MODEL_NAME,
                messages=messages
            )
            return second_response.choices[0].message.content
        else:
            return response_message.content
            
    except Exception as e:
        print(f"Error calling LLM: {e}")
        return "Üzgünüm, şu anda sistemimizde bir hata oluştu. Lütfen daha sonra tekrar deneyiniz."
