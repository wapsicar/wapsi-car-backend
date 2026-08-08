"use strict";
const database=require("../config/database");
const run=async(date=new Date(Date.now()-86400000).toISOString().slice(0,10))=>{const [result]=await database.getPool().execute(`INSERT INTO daily_booking_statistics
  (stat_date,total_bookings,completed_bookings,cancelled_bookings,expired_bookings,gross_booking_value,commission_value,created_at,updated_at)
  SELECT ?,COUNT(*),SUM(status='ride_completed'),SUM(status='cancelled'),SUM(status='expired'),COALESCE(SUM(CASE WHEN status='ride_completed' THEN final_fare ELSE 0 END),0),COALESCE(SUM(CASE WHEN status='ride_completed' THEN commission_amount ELSE 0 END),0),NOW(),NOW()
  FROM bookings WHERE created_at >= ? AND created_at < DATE_ADD(?, INTERVAL 1 DAY)
  ON DUPLICATE KEY UPDATE total_bookings=VALUES(total_bookings),completed_bookings=VALUES(completed_bookings),cancelled_bookings=VALUES(cancelled_bookings),expired_bookings=VALUES(expired_bookings),gross_booking_value=VALUES(gross_booking_value),commission_value=VALUES(commission_value),updated_at=NOW()`,[date,date,date]);return{date,affectedRows:result.affectedRows};};module.exports={run};
