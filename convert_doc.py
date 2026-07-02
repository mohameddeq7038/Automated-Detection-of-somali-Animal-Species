import markdown
import codecs
import os

md_path = r"C:\Users\kct\.gemini\antigravity\brain\fb913559-850c-47a0-a7d4-74f939ea21e6\chapter4.md"
with codecs.open(md_path, "r", encoding="utf-8") as f:
    text = f.read()

# Convert markdown to HTML, including tables
html = markdown.markdown(text, extensions=['tables'])

# MS Word understands HTML saved as a .doc file.
# We embed basic styles so the tables look nice with borders in Word.
html_template = f"""
<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head>
<meta charset="utf-8">
<style>
body {{ font-family: "Times New Roman", Times, serif; font-size: 12pt; line-height: 1.5; }}
h1, h2, h3 {{ font-family: "Arial", sans-serif; }}
table {{ border-collapse: collapse; width: 100%; margin-bottom: 20px; }}
th, td {{ border: 1px solid black; padding: 8px; text-align: left; }}
th {{ background-color: #f2f2f2; font-weight: bold; }}
img {{ max-width: 600px; height: auto; display: block; margin: 15px auto; }}
</style>
</head>
<body>
{html}
</body>
</html>
"""

out_path = r"C:\Users\kct\Desktop\project\Chapter_4_Thesis_Expanded.doc"
with codecs.open(out_path, "w", encoding="utf-8") as f:
    f.write(html_template)

print("Saved to", out_path)
