import fs from 'fs';
import path from 'path';
import { parse } from 'csv-pipe';

type ChargingPoint = {
    ev_charger_registration_code: string;
    operator: string;
    num_charging_outlets: number;
    ev_cp_id: string;
    plug_type: string;
    charging_speed: number;
    postal_code: string;
    block_house_no: string;
    street_name: string;
    building_name: string;
    floor_no: string;
    lot_no: string;
    is_publicly_accessible: boolean;
    longitude: number;
    latitude: number;
    registration_date: Date;
    type_of_parking_lot?: string; // Optional field
};

let chargingPoints: ChargingPoint[] = [];

export async function loadChargingPoints(): Promise<ChargingPoint[]> {
    if (chargingPoints.length > 0) {
        return chargingPoints; // Return cached data if already loaded
    }

    const filePath = path.join(process.cwd(), 'public', 'data', 'ev_charging_points_2026.csv');
    const csvText = fs.readFileSync(filePath, 'utf-8');

    const parsedData = parse(csvText, { dynamicTyping: true, header: true });
    chargingPoints = parsedData.map((row: any) => ({
        ev_charger_registration_code: row.ev_charger_registration_code,
        operator: row.operator,
        num_charging_outlets: Number(row.num_charging_outlets),
        ev_cp_id: row.ev_cp_id,
        plug_type: row.plug_type,
        charging_speed: Number(row.charging_speed),
        postal_code: row.postal_code,
        block_house_no: row.block_house_no,
        street_name: row.street_name,
        building_name: row.building_name,
        floor_no: row.floor_no,
        lot_no: row.lot_no,
        is_publicly_accessible: row.is_publicly_accessible.toLowerCase() === 'yes',
        longitude: Number(row.longitude),
        latitude: Number(row.latitude),
        registration_date: new Date(row.registration_date),
        type_of_parking_lot: row.type_of_parking_lot || undefined, // Handle optional field
    }));
    

    return chargingPoints;
}