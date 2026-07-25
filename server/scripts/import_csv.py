import csv
import sys
from pathlib import Path
from datetime import datetime

sys.path.append(str(Path(__file__).parent.parent))

from app.core.database import SessionLocal
from app.core.models import EVChargingPoint

def import_csv(csv_path):
    db = SessionLocal()
    with open(csv_path, 'r') as f:
        reader = csv.DictReader(f)
        for row in reader:
            charger = EVChargingPoint(
                ev_charger_registration_code=row['ev_charger_registration_code'],
                operator=row.get('operator') or None,
                num_charging_outlets=int(row['num_charging_outlets']) if row['num_charging_outlets'] else None,
                ev_cp_id=row['ev_cp_id'],
                plug_type=row.get('plug_type') or None,
                charging_speed=row.get('charging_speed') or None,
                postal_code=row.get('postal_code') or None,
                block_house_no=row.get('block_house_no') or None,
                street_name=row.get('street_name') or None,
                building_name=row.get('building_name') or None,
                floor_no=row.get('floor_no') or None,
                lot_no=row.get('lot_no') or None,
                is_publicly_accessible=True if row.get('is_publicly_accessible', '').lower() == 'yes' else False,
                longitude=float(row['longitude']) if row['longitude'] else None,
                latitude=float(row['latitude']) if row['latitude'] else None,
                registration_date=datetime.strptime(row['registration_date'], '%d/%m/%Y').date() if row['registration_date'] else None,
                type_of_parking_lot=row.get('type_of_parking_lot') or None
            )
            db.add(charger)
        db.commit()
    db.close()
    print(f"Imported data from {csv_path}")

if __name__ == "__main__":
    import sys
    if len(sys.argv) < 2:
        print("Usage: python import_csv.py <path_to_csv>")
        sys.exit(1)
    import_csv(sys.argv[1])