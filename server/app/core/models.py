from sqlalchemy import Column, Integer, String, Boolean, Float, Date
from app.core.database import Base

class EVChargingPoint(Base):
    __tablename__ = "ev_charging_points"

    id = Column(Integer, primary_key=True, index=True)
    ev_charger_registration_code = Column(String(50), nullable=False)
    operator = Column(String(100))
    num_charging_outlets = Column(Integer)
    ev_cp_id = Column(String(50), unique=True, index=True)
    plug_type = Column(String(50))
    charging_speed = Column(String(20))
    postal_code = Column(String(10))
    block_house_no = Column(String(20))
    street_name = Column(String(100))
    building_name = Column(String(100))
    floor_no = Column(String(10))
    lot_no = Column(String(20))
    is_publicly_accessible = Column(Boolean)
    longitude = Column(Float)
    latitude = Column(Float)
    registration_date = Column(Date)
    type_of_parking_lot = Column(String(50))