"""Đóng gói:
- index.html  : giao diện (GitHub Pages), đọc địa chỉ máy chủ trong config.js
- apps-script/Code.gs : một file duy nhất để dán vào Google Apps Script (ghép Rules, Core, Seed, Code)
"""
import os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda p: open(os.path.join(root, p), encoding="utf-8").read()
def wr(p, s): open(os.path.join(root, p), "w", encoding="utf-8").write(s)
rules, core = rd("src/server/Rules.gs"), rd("src/server/Core.gs")
app = rd("src/App.src.html").replace("/*RULES*/", rules).replace("/*CORE*/", core).replace("/*DEMO*/", "")
app = app.replace("<head>", '<head>\n<script src="config.js"></script>', 1)
wr("index.html", app)
wr("apps-script/Code.gs", "\n\n".join([rd("src/server/Code.gs"), rules, core, rd("src/server/Seed.gs")]))
print("Đã tạo index.html và apps-script/Code.gs")
