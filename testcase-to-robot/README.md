# testcase-to-robot

Skill สำหรับ [Claude Code](https://code.claude.com) — ส่วนหนึ่งของ repo [claude-skills](../README.md)

แปลง test case ภาษาคน (พิมพ์ในแชท หรือไฟล์ Excel/CSV/Word/PDF) เป็นเทส Robot Framework + Appium ที่รันได้จริง รันเทสให้ แก้เฉพาะส่วนที่เทสผิด และเปิด Pull Request ให้ทีมรีวิว เหมาะกับ QA ที่ไม่เขียนโค้ด

### ต้องมีอะไรก่อน

- ติดตั้ง Claude Code บนคอมแล้ว
- clone repo เทส Robot Framework ของทีมไว้บนคอมแล้ว
- ติดตั้ง Robot Framework, AppiumLibrary และ Appium แล้ว (ตามคู่มือ setup ของ repo เทส)
- เสียบแท็บเล็ต/มือถือผ่าน USB หรือเปิด emulator ไว้ (ถ้าจะให้ skill รันเทสให้)

### ติดตั้ง (ทำครั้งเดียว)

> ถ้าคุณ clone repo `claude-skills` ทั้งก้อนไว้ที่ `~/.claude/skills` อยู่แล้ว ไม่ต้องทำขั้นตอนนี้ แค่ `git -C ~/.claude/skills pull`

1. เปิดโปรแกรม Terminal
2. ดาวน์โหลด repo นี้

```bash
git clone https://github.com/Skywork1234/claude-skills.git ~/claude-skills
```

3. สร้างโฟลเดอร์ skills ของ Claude Code (ถ้ามีอยู่แล้วคำสั่งนี้ไม่ทำอะไร)

```bash
mkdir -p ~/.claude/skills
```

4. คัดลอก skill ไปไว้ในโฟลเดอร์นั้น

```bash
cp -R ~/claude-skills/testcase-to-robot ~/.claude/skills/
```

5. ปิดแล้วเปิด Claude Code ใหม่ พิมพ์ `/` จะเห็น `testcase-to-robot` ในรายการ

### อัปเดตเป็นเวอร์ชันใหม่

```bash
git -C ~/claude-skills pull
```

```bash
rm -rf ~/.claude/skills/testcase-to-robot && cp -R ~/claude-skills/testcase-to-robot ~/.claude/skills/
```

### วิธีใช้

1. เปิด Terminal แล้วเข้าไปที่โฟลเดอร์ repo เทสของทีม แล้วเปิด Claude Code

```bash
cd <โฟลเดอร์ repo เทส>
```

```bash
claude
```

2. พิมพ์ความต้องการ เช่น

```
/testcase-to-robot เปิดหมวดมือถือ กดการ์ดสินค้าตัวแรก เลือกความจุ 256GB แล้วเช็กว่าปุ่ม "เลือก" กดได้
```

หรือแนบไฟล์ test case

```
/testcase-to-robot แปลง test case ในไฟล์ ~/Downloads/testcases.xlsx ให้หน่อย
```

3. skill จะ
   - สรุปแผนเป็นภาษาคน และถามจุดที่ไม่ชัด → คุณตอบ / ยืนยัน
   - เขียนไฟล์เทส ใช้ keyword ที่ทีมมีอยู่แล้ว ถ้าไม่มี locator จะอ่านจากแอปจริง
   - เช็กว่าเสียบเครื่องและเปิด Appium แล้ว จากนั้นรันเทสให้
   - ถ้าเทสเขียนผิดจะแก้เอง (สูงสุด 3 รอบ) — **จะไม่แก้ผลที่คาดหวังเพื่อให้เทสผ่าน**
   - ถ้าเจอบั๊กจริงของแอป จะร่าง bug report ให้ และถามก่อนเปิด ticket
   - ถามก่อนส่งเข้า repo แล้วเปิด Pull Request ให้ทีมรีวิว

### ครั้งแรกในแต่ละ repo: config ของทีม

skill นี้ไม่มีข้อมูลเฉพาะของบริษัทอยู่ในตัว ข้อมูลของทีม (คำสั่งรันเทส, branch ที่เปิด PR ไป, รูปแบบชื่อ bug ฯลฯ) เก็บในไฟล์ `.claude/qa-skill.yaml` **ใน repo เทสของทีม**

ครั้งแรกที่ใช้ ถ้ายังไม่มีไฟล์นี้ skill จะอ่านคู่มือใน repo แล้วร่างให้คุณยืนยัน จากนั้นส่งเข้า repo พร้อม PR แรก ทุกคนในทีมจะใช้ค่าเดียวกัน ดูตัวอย่างช่องต่าง ๆ ได้ที่ [`config-template.yaml`](testcase-to-robot/references/config-template.yaml)

ค่าที่เป็นของแต่ละคน (เช่นชื่อ AWS/SSO profile ที่ใช้ push) เก็บที่ `~/.claude/qa-skill.local.yaml` บนเครื่องคุณเท่านั้น skill จะถามครั้งแรกแล้วจำไว้

### ความปลอดภัย

- skill จะไม่เขียนรหัสผ่าน/token ลงไฟล์เทสหรือ commit ขึ้น repo
- skill ถามก่อนทุกครั้งที่จะ push, เปิด PR หรือเปิด/คอมเมนต์ ticket
- skill จะไม่แก้หรือลบ test case เดิมของทีม
