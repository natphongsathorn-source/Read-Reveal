# Read & Reveal | GitHub Pages Starter

โปรเจกต์นี้นำเว็บ Read & Reveal เวอร์ชัน HTML เดิมมาเตรียมเป็น repository สำหรับ deploy ผ่าน GitHub Pages

## มีอะไรอยู่ในชุดนี้
- `index.html` — เว็บ Read & Reveal เดิม (บทอ่าน, คลิกคำศัพท์, คำแปล/คำอธิบาย, เสียงอ่าน, quiz, saved vocabulary, flashcards, import/export)
- `.github/workflows/deploy.yml` — GitHub Actions workflow สำหรับ deploy อัตโนมัติเมื่อ push เข้า `main`
- `SETUP.md` — คู่มือตั้งค่า GitHub Pages และ Firebase

## Deploy ด้วย GitHub Pages
1. สร้าง repository ใหม่บน GitHub เช่น `read-reveal`.
2. อัปโหลดไฟล์ทั้งหมดในโฟลเดอร์นี้เข้า repository (หรือใช้ Git เพื่อ push).
3. ไปที่ **Settings → Pages**.
4. ตั้ง **Build and deployment → Source: GitHub Actions**.
5. Push commit เข้า branch `main` หรือกด **Actions → Deploy** เพื่อเริ่ม workflow.
6. เมื่อ workflow สำเร็จ GitHub จะแสดง URL เว็บในหน้า Actions หรือ Settings → Pages.

## สำคัญเรื่อง AI API key
เว็บต้นฉบับเรียก Gemini API จาก browser โดยให้ผู้ใช้กรอก API key เองในช่อง AI Story Generator ซึ่งเหมาะกับการทดลองส่วนตัวเท่านั้น:
- อย่าใส่ API key ของเจ้าของเว็บแบบ hard-code ลงใน `index.html`, GitHub repo หรือไฟล์ public
- หากเปิดให้คนทั่วไปใช้ ควรเปลี่ยนการเรียก AI ให้ผ่าน backend/serverless endpoint (เช่น Firebase Cloud Functions) และจำกัดการใช้งาน/โควตา
- การซ่อนช่องหรือ obfuscate key ใน frontend ไม่ได้ทำให้ key ปลอดภัย

## ข้อจำกัดของเวอร์ชันเริ่มต้น
- GitHub Pages เป็น static hosting ไม่ใช่ backend
- Firebase Cloud Sync ใน source เดิมจะทำงานก็ต่อเมื่อมี Firebase config/runtime ที่ถูกส่งให้หน้าเว็บ; บน GitHub Pages ปกติยังต้องตั้งค่า Firebase ตามคู่มือ
- หากยังไม่ตั้ง Firebase เว็บควรใช้ส่วนที่ทำงานใน browser ได้ แต่ข้อมูลอาจอยู่เฉพาะเครื่อง/เบราว์เซอร์
- ก่อนเผยแพร่จริงควรตรวจ Firebase Security Rules และทดสอบบนมือถือ/desktop

## Next steps
แนะนำให้พัฒนาต่อเป็น:
1. Firebase Auth (บัญชีผู้ใช้) + Firestore (sync คำศัพท์/บทความข้ามเครื่อง)
2. Firebase Security Rules แบบ private-per-user
3. Firebase Cloud Functions หรือ backend proxy สำหรับ Gemini โดยเก็บ key ใน server secrets
4. หน้า dashboard สำหรับ progress, streak, quiz score และ review schedule
