'use strict';
const express = require('express');
const { getDb } = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);
const db = () => getDb();
router.get('/', (req, res) => {
  const from = String(req.query.from || ''); const to = String(req.query.to || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return res.status(400).json({ error: 'A valid date range is required.' });
  res.json({ appointments: db().prepare(`SELECT a.*, c.full_name customer_name, c.phone customer_phone FROM appointments a JOIN customers c ON c.id=a.customer_id WHERE a.date >= ? AND a.date <= ? ORDER BY a.date,a.start_time`).all(from,to) });
});
router.post('/', (req,res) => {
 const { customer_id, date, start_time, duration, service, notes } = req.body;
 if (!Number.isInteger(Number(customer_id)) || !/^\d{4}-\d{2}-\d{2}$/.test(date||'') || !/^\d{2}:\d{2}$/.test(start_time||'') || !Number.isInteger(Number(duration)) || duration < 10 || duration > 480 || !String(service||'').trim()) return res.status(400).json({error:'Please enter a customer, date, time, service, and duration (10–480 minutes).'});
 const end = new Date(`2000-01-01T${start_time}:00`); end.setMinutes(end.getMinutes()+Number(duration)); const endTime = `${String(end.getHours()).padStart(2,'0')}:${String(end.getMinutes()).padStart(2,'0')}`;
 const dbi=db(); if(!dbi.prepare('SELECT id FROM customers WHERE id=?').get(Number(customer_id))) return res.status(404).json({error:'Customer not found.'});
 const overlap=dbi.prepare(`SELECT id FROM appointments WHERE date=? AND status!='cancelled' AND start_time < ? AND time(start_time, '+' || duration || ' minutes') > ?`).get(date,endTime,start_time);
 if(overlap) return res.status(409).json({error:'That time overlaps another appointment.'});
 const result=dbi.prepare(`INSERT INTO appointments(customer_id,date,start_time,duration,service,notes,status,created_at) VALUES(?,?,?,?,?,?,'booked',?)`).run(Number(customer_id),date,start_time,Number(duration),String(service).trim(),String(notes||''),new Date().toISOString());
 res.status(201).json({appointment:dbi.prepare('SELECT a.*,c.full_name customer_name,c.phone customer_phone FROM appointments a JOIN customers c ON c.id=a.customer_id WHERE a.id=?').get(result.lastInsertRowid)});
});
router.put('/:id', (req,res) => { const status=req.body.status; if(!['booked','confirmed','completed','cancelled','no_show'].includes(status)) return res.status(400).json({error:'Invalid appointment status.'}); const result=db().prepare('UPDATE appointments SET status=? WHERE id=?').run(status,Number(req.params.id)); if(!result.changes) return res.status(404).json({error:'Appointment not found.'}); res.json({ok:true}); });
router.delete('/:id',(req,res)=>{const result=db().prepare('DELETE FROM appointments WHERE id=?').run(Number(req.params.id)); if(!result.changes)return res.status(404).json({error:'Appointment not found.'});res.json({ok:true});});
module.exports=router;
