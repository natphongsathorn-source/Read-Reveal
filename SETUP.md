# Setup Guide

## A. GitHub Pages (เว็บกึ่งออนไลน์)
1. สร้าง GitHub repository ใหม่
2. อัปโหลด `index.html`, `README.md`, `SETUP.md`, `.gitignore` และโฟลเดอร์ `.github/workflows`
3. เลือก branch `main`
4. เปิด Settings → Pages → Source: GitHub Actions
5. Push/commit แล้วรอ workflow `Deploy Read & Reveal to GitHub Pages` ให้สำเร็จ
6. เปิด URL ที่ GitHub Pages แจ้งให้

## B. Firebase Cloud Sync
โค้ดเดิมรองรับ Firebase Auth/Firestore ผ่านตัวแปร runtime `__firebase_config` และ `__app_id` แต่ GitHub Pages ไม่ได้ inject ตัวแปรเหล่านี้ให้อัตโนมัติ

สำหรับการต่อ Firebase แบบ production ควร:
- สร้าง Firebase project
- เปิด Authentication และเลือกวิธี sign-in ที่เหมาะสม
- สร้าง Firestore Database
- กำหนด config ให้หน้าเว็บผ่านไฟล์ config แยก (Firebase web config เป็น client config ไม่ใช่ server secret แต่ต้องมี Security Rules ที่ถูกต้อง)
- แก้ `initCloudStorage()` ให้ initialize จาก config ของโปรเจกต์ และใช้ path/data model ที่เหมาะกับผู้ใช้จริง
- ตั้ง Firestore Rules ให้ผู้ใช้เข้าถึงเฉพาะข้อมูลของ UID ตัวเอง และทดสอบ Rules ใน Firebase Emulator

**อย่าเปิด Firestore แบบ test mode หรือ allow read/write ทุกคนใน production.**

## C. Gemini AI
เวอร์ชันเดิมให้ผู้ใช้ใส่ Gemini API key ในช่อง AI Generator และยิง API จาก browser โดยตรง
- ใช้สำหรับ demo/ส่วนตัวเท่านั้น
- ถ้าจะให้หลายคนใช้ อย่าแจก key ของเจ้าของเว็บใน frontend
- สร้าง callable HTTPS endpoint / Cloud Function ให้รับ topic, ตรวจสิทธิ์และ quota, เรียก Gemini ฝั่ง server และส่งเฉพาะผลลัพธ์กลับมา
- เก็บ key ด้วย server-side secret/environment configuration ไม่ commit ลง GitHub

## D. ตรวจสอบก่อนเปิดเว็บ
- ทดสอบ Chrome, Edge, Firefox และมือถือ
- ตรวจ Firebase rules, auth flow, data ownership
- จำกัดจำนวน/ความยาว prompt และ rate limit AI
- ใส่ Privacy Policy หากเก็บข้อมูลบัญชีหรือข้อมูลการเรียน
