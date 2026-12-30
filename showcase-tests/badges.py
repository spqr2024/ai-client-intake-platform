"""Generate static SVG badges from the passing CI run that publishes Pages."""
from pathlib import Path
from xml.etree import ElementTree as ET
import json

reports = Path("reports")
coverage = float(ET.parse(reports / "coverage.xml").getroot().attrib["line-rate"])
backend = len(ET.parse(reports / "backend.xml").findall(".//testcase"))
frontend = json.loads((reports / "frontend.json").read_text())["numPassedTests"]
assert backend > 0 and frontend > 0 and 0 < coverage <= 1


def badge(label, value, file):
    Path("site", file + ".svg").write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="148" height="24" role="img" aria-label="{label} {value}">'
        '<rect width="148" height="24" rx="5" fill="#263453"/>'
        '<path fill="#11674f" d="M85 0h58q5 0 5 5v14q0 5-5 5H85z"/>'
        '<g text-anchor="middle" fill="white" font-family="Verdana, sans-serif" font-size="11">'
        f'<text x="42" y="16">{label}</text><text x="116" y="16">{value}</text></g></svg>'
    )


badge("unit tests", str(backend + frontend), "tests")
badge("API coverage", f"{coverage:.1%}", "coverage")
