from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

class ProductBase(BaseModel):
    name: str
    description: Optional[str] = None
    price: float
    stock: int
    low_stock_threshold: int = 10
    supplier_email: Optional[str] = None

class ProductCreate(ProductBase):
    pass

class Product(ProductBase):
    id: int
    class Config:
        from_attributes = True

class CustomerBase(BaseModel):
    name: str
    phone: str
    email: str

class CustomerCreate(CustomerBase):
    pass

class Customer(CustomerBase):
    id: int
    class Config:
        from_attributes = True

class OrderBase(BaseModel):
    quantity: int
    total_price: float
    status: str = "Hazırlanıyor"
    cargo_tracking_number: Optional[str] = None

class OrderCreate(OrderBase):
    customer_id: int
    product_id: int

class Order(OrderBase):
    id: int
    customer_id: int
    product_id: int
    created_at: datetime
    class Config:
        from_attributes = True

class ChatRequest(BaseModel):
    message: str
    customer_phone: Optional[str] = None

class ChatResponse(BaseModel):
    reply: str

class ProductStockUpdate(BaseModel):
    stock: int

class FinanceReport(BaseModel):
    id: int
    title: str
    content: str
    created_at: datetime
    
    class Config:
        from_attributes = True
