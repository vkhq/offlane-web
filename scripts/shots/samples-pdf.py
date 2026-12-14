#!/usr/bin/env python3
# Writes the sample PDFs the screenshots open in Offlane's PDF tools, in
# shots/samples: an invoice, a lease, a report of four pages with charts and
# two photos, a handbook of twelve pages, and a bank
# statement that opens only with a password. Every name,
# address and number in them is made up; the phone numbers are from the
# range set aside for drama, and the addresses are at example.com.
#
#   python3 scripts/shots/samples-pdf.py
#
# It needs reportlab (pip install reportlab), and the photos samples.mjs
# makes, which go into the report as they are, at full size, as a phone's
# photos go into a document: that is what makes the report weigh some
# megabytes, and what compressing a PDF makes smaller. The files come out the
# same each time, so they only change when this script or the photos do.

from pathlib import Path

from reportlab import rl_config
from reportlab.graphics.charts.barcharts import VerticalBarChart
from reportlab.graphics.charts.linecharts import HorizontalLineChart
from reportlab.graphics.shapes import Drawing, String
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.lib.pdfencrypt import StandardEncryption
from reportlab.platypus import (
    Image,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

# The same dates and ids in every file, so they come out the same each time.
rl_config.invariant = 1

OUT = Path(__file__).resolve().parent.parent.parent / "shots" / "samples"
INK = colors.HexColor("#1f2933")
SOFT = colors.HexColor("#616e7c")
ACCENT = colors.HexColor("#2d6f8f")
LINE = colors.HexColor("#d9e2ec")

styles = getSampleStyleSheet()
body = ParagraphStyle("body", parent=styles["BodyText"], fontName="Helvetica", fontSize=10.5, leading=15, textColor=INK)
small = ParagraphStyle("small", parent=body, fontSize=9, leading=12, textColor=SOFT)
title = ParagraphStyle("title", parent=body, fontName="Helvetica-Bold", fontSize=22, leading=28, spaceAfter=6)
heading = ParagraphStyle("heading", parent=body, fontName="Helvetica-Bold", fontSize=13, leading=18, spaceBefore=12, spaceAfter=4)


def document(name, subject, password=None):
    doc = SimpleDocTemplate(
        str(OUT / name),
        pagesize=A4,
        leftMargin=22 * mm,
        rightMargin=22 * mm,
        topMargin=20 * mm,
        bottomMargin=20 * mm,
        title=subject,
        author="Example Ltd",
        subject=subject,
        creator="Example Ltd",
        encrypt=StandardEncryption(password, canPrint=1) if password else None,
    )
    return doc


def fixed(canvas, _doc):
    # The page's number at its foot.
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(SOFT)
    canvas.drawRightString(A4[0] - 22 * mm, 12 * mm, f"Page {canvas.getPageNumber()}")


def invoice():
    doc = document("Invoice 0142.pdf", "Invoice 0142")
    rows = [
        ["Description", "Hours", "Rate", "Amount"],
        ["Garden design: site visit and survey", "6", "£45.00", "£270.00"],
        ["Planting plan, two drawings", "10", "£45.00", "£450.00"],
        ["Plants and compost (at cost)", "", "", "£312.40"],
        ["Planting, two days", "14", "£38.00", "£532.00"],
        ["", "", "Subtotal", "£1,564.40"],
        ["", "", "VAT at 20%", "£312.88"],
        ["", "", "Total due", "£1,877.28"],
    ]
    table = Table(rows, colWidths=[88 * mm, 20 * mm, 28 * mm, 30 * mm])
    table.setStyle(
        TableStyle(
            [
                ("FONT", (0, 0), (-1, 0), "Helvetica-Bold", 10),
                ("FONT", (0, 1), (-1, -1), "Helvetica", 10),
                ("FONT", (2, -1), (-1, -1), "Helvetica-Bold", 11),
                ("TEXTCOLOR", (0, 0), (-1, -1), INK),
                ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                ("LINEBELOW", (0, 0), (-1, 0), 1, ACCENT),
                ("LINEBELOW", (0, 1), (-1, 4), 0.5, LINE),
                ("LINEABOVE", (2, -1), (-1, -1), 1, INK),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ]
        )
    )
    story = [
        Paragraph("Fernleaf Gardens", ParagraphStyle("brand", parent=title, textColor=ACCENT)),
        Paragraph("12 Orchard Row, Millbrook MB4 2QT · accounts@example.com · 01632 960 418", small),
        Spacer(1, 14 * mm),
        Paragraph("Invoice 0142", title),
        Paragraph("Issued 2 March 2026 · Due 1 April 2026", small),
        Spacer(1, 8 * mm),
        Paragraph("<b>Billed to</b><br/>Harbour View Guest House<br/>3 Quay Street, Porthaven PH2 7QS", body),
        Spacer(1, 10 * mm),
        table,
        Spacer(1, 12 * mm),
        Paragraph("Please pay by bank transfer to Fernleaf Gardens, sort code 00-00-00, account 00000000, quoting 0142.", body),
        Spacer(1, 4 * mm),
        Paragraph("Thank you for your custom.", body),
    ]
    doc.build(story, onFirstPage=fixed, onLaterPages=fixed)


def lease():
    doc = document("Lease 2026.pdf", "Tenancy agreement")
    clauses = [
        ("1. The property", "The landlord lets to the tenant the flat known as Flat 4B, 27 Quay Street, Porthaven PH2 7QS, with the use of the shared garden and one bicycle space in the store."),
        ("2. The term", "The tenancy begins on 1 April 2026 and lasts for twelve months, ending on 31 March 2027. After that it continues from month to month until either party gives notice."),
        ("3. The rent", "The rent is £950 a month, paid in advance on the first day of each month by standing order. The first payment is due on signing."),
        ("4. The deposit", "The tenant pays a deposit of £1,095, which is held in a government-approved scheme and returned within ten days of the end of the tenancy, less any agreed deductions."),
        ("5. Looking after the flat", "The tenant keeps the flat clean and in good order, reports any repair needed promptly, and does not make changes to it without the landlord's written consent."),
        ("6. Repairs", "The landlord keeps the structure, the heating and hot water, and the wiring and plumbing in repair, and carries out repairs within a reasonable time of being told of them."),
        ("7. Pets and smoking", "The tenant may keep one cat. No smoking is allowed inside the flat or in the shared hallway."),
        ("8. Ending the tenancy", "After the first twelve months, the tenant may end the tenancy by giving one month's notice in writing, and the landlord by giving two months' notice."),
    ]
    story = [
        Paragraph("Tenancy Agreement", title),
        Paragraph("An assured shorthold tenancy · Signed 14 March 2026", small),
        Spacer(1, 8 * mm),
        Paragraph("<b>Landlord:</b> Morwenna Tregarthen, 9 Chapel Hill, Porthaven PH2 7RA", body),
        Paragraph("<b>Tenant:</b> Idris Penhallow, telephone 01632 960 271", body),
        Paragraph("<b>Agent:</b> Quayside Lettings, lettings@example.com", body),
        Spacer(1, 4 * mm),
    ]
    for head, text in clauses:
        story += [Paragraph(head, heading), Paragraph(text, body)]
    story += [PageBreak(), Paragraph("Signatures", heading)]
    signatures = Table(
        [
            ["Landlord", "Tenant"],
            ["\n\n\n", "\n\n\n"],
            ["Morwenna Tregarthen", "Idris Penhallow"],
            ["Date:", "Date:"],
        ],
        colWidths=[80 * mm, 80 * mm],
    )
    signatures.setStyle(
        TableStyle(
            [
                ("FONT", (0, 0), (-1, -1), "Helvetica", 10),
                ("FONT", (0, 0), (-1, 0), "Helvetica-Bold", 10),
                ("TEXTCOLOR", (0, 0), (-1, -1), INK),
                ("LINEBELOW", (0, 1), (0, 1), 0.8, INK),
                ("LINEBELOW", (1, 1), (1, 1), 0.8, INK),
                ("RIGHTPADDING", (0, 0), (0, -1), 14),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story += [Spacer(1, 4 * mm), signatures]
    doc.build(story, onFirstPage=fixed, onLaterPages=fixed)


def bar_chart():
    drawing = Drawing(160 * mm, 70 * mm)
    chart = VerticalBarChart()
    chart.x, chart.y, chart.width, chart.height = 14 * mm, 10 * mm, 140 * mm, 52 * mm
    chart.data = [[42, 51, 58, 66], [38, 44, 49, 61]]
    chart.categoryAxis.categoryNames = ["Q1", "Q2", "Q3", "Q4"]
    chart.valueAxis.valueMin, chart.valueAxis.valueMax, chart.valueAxis.valueStep = 0, 80, 20
    chart.bars[0].fillColor = ACCENT
    chart.bars[1].fillColor = colors.HexColor("#9cc0a0")
    for bars in (chart.bars[0], chart.bars[1]):
        bars.strokeColor = None
    chart.barSpacing, chart.groupSpacing = 2, 14
    chart.valueAxis.labels.fontName = chart.categoryAxis.labels.fontName = "Helvetica"
    drawing.add(chart)
    drawing.add(String(14 * mm, 65 * mm, "Visitors (thousands): 2026 in blue, 2025 in green", fontName="Helvetica", fontSize=9, fillColor=SOFT))
    return drawing


def line_chart():
    drawing = Drawing(160 * mm, 64 * mm)
    chart = HorizontalLineChart()
    chart.x, chart.y, chart.width, chart.height = 14 * mm, 10 * mm, 140 * mm, 46 * mm
    chart.data = [[3.1, 3.4, 3.9, 4.6, 5.2, 6.0, 6.8, 7.1, 6.2, 5.1, 4.0, 3.6]]
    chart.categoryAxis.categoryNames = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"]
    chart.valueAxis.valueMin, chart.valueAxis.valueMax, chart.valueAxis.valueStep = 0, 8, 2
    chart.lines[0].strokeColor = ACCENT
    chart.lines[0].strokeWidth = 2.5
    chart.valueAxis.labels.fontName = chart.categoryAxis.labels.fontName = "Helvetica"
    drawing.add(chart)
    drawing.add(String(14 * mm, 59 * mm, "Ferry passengers each month (thousands)", fontName="Helvetica", fontSize=9, fillColor=SOFT))
    return drawing


def photo(name, caption):
    # A photo across the text's width, at its own shape, with a line under it.
    width = A4[0] - 44 * mm
    picture = Image(str(OUT / name), width=width, height=width * 2666 / 4000)
    return [Spacer(1, 3 * mm), picture, Paragraph(caption, small), Spacer(1, 2 * mm)]


def report():
    doc = document("Quarterly report.pdf", "Porthaven Harbour: year in review")
    figures = Table(
        [
            ["", "2025", "2026", "Change"],
            ["Visitors", "169,000", "217,000", "+28%"],
            ["Ferry passengers", "58,400", "62,700", "+7%"],
            ["Moorings let", "112", "124", "+11%"],
            ["Income", "£1.42m", "£1.71m", "+20%"],
        ],
        colWidths=[60 * mm, 32 * mm, 32 * mm, 32 * mm],
    )
    figures.setStyle(
        TableStyle(
            [
                ("FONT", (0, 0), (-1, -1), "Helvetica", 10),
                ("FONT", (0, 0), (-1, 0), "Helvetica-Bold", 10),
                ("TEXTCOLOR", (0, 0), (-1, -1), INK),
                ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                ("LINEBELOW", (0, 0), (-1, 0), 1, ACCENT),
                ("LINEBELOW", (0, 1), (-1, -1), 0.5, LINE),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story = [
        Paragraph("Porthaven Harbour", ParagraphStyle("kicker", parent=small, textColor=ACCENT, fontName="Helvetica-Bold")),
        Paragraph("The Year in Review", title),
        Paragraph("A report to the harbour board · March 2026", small),
        Spacer(1, 8 * mm),
        Paragraph("Summary", heading),
        Paragraph(
            "It was the harbour's busiest year since records began. More people came, and they stayed longer: "
            "the new pontoon opened in May, the summer ferry ran an extra crossing each day, and the quay market "
            "moved to Saturdays. Income rose by a fifth, most of it from moorings and the market's pitches.",
            body,
        ),
        Spacer(1, 4 * mm),
        figures,
        Paragraph("Visitors by quarter", heading),
        bar_chart(),
        PageBreak(),
        Paragraph("Ferry passengers", heading),
        Paragraph(
            "Passengers rose through the spring to a peak in August, when the extra crossing ran full most days. "
            "The winter timetable keeps two crossings a day.",
            body,
        ),
        line_chart(),
        Paragraph("The new pontoon", heading),
        Paragraph(
            "The pontoon opened in May with forty berths, and every one was let by July. Visiting boats now "
            "raft on its outer side, which has freed the old quay wall for the fishing fleet.",
            body,
        ),
        *photo("Harbour morning.jpg", "The harbour on a summer morning, from the end of the new pontoon."),
        PageBreak(),
        Paragraph("The coast path", heading),
        Paragraph(
            "The path over the hills to the lighthouse was rebuilt with the parish council. Walkers who come for "
            "it stay for lunch on the quay, which the café and the market both noticed.",
            body,
        ),
        *photo("Hills at dusk.jpg", "The hills above the harbour at dusk, from the coast path."),
        PageBreak(),
        Paragraph("Next year", heading),
        Paragraph(
            "The board proposes to resurface the north quay in the autumn, when the harbour is quiet, to add "
            "twelve moorings on the new pontoon, and to keep the extra summer crossing. The cost and how it is "
            "met are set out in the budget, which follows separately.",
            body,
        ),
        Spacer(1, 6 * mm),
        Paragraph("Questions to the harbour office, office@example.com, or 01632 960 935.", small),
    ]
    doc.build(story, onFirstPage=fixed, onLaterPages=fixed)


def handbook():
    # Twelve pages, one section to a page, for the tools that work on pages.
    doc = document("Harbour handbook.pdf", "Porthaven Harbour: handbook for berth holders")
    sections = [
        ("Welcome", "This handbook is for everyone who keeps a boat in Porthaven. It sets out how the harbour works, what we ask of you, and where to find help."),
        ("The harbour office", "The office on the north quay is open from eight until six in summer and nine until four in winter. Call 01632 960 935, or write to office@example.com."),
        ("Tides", "The harbour dries at low water springs. The sill gate opens two and a half hours either side of high water. Tide tables are posted at the office and on the gate."),
        ("Berths", "Each berth is let for a year from 1 April. Berths are numbered from the pontoon's root, odd numbers to the north. Please keep to your own berth."),
        ("Visitors", "Visiting boats raft on the outer pontoon. Report to the office on arrival. The first night is free for boats under eight metres."),
        ("Fuel and water", "Diesel is sold from the fuel berth at the end of the south quay during office hours. Fresh water points are at every fourth berth."),
        ("Waste", "Oil, batteries and paint go in the marked bins behind the office. General waste and recycling go in the bins at the root of the pontoon."),
        ("Safety", "Lifebuoys and ladders are at every twentieth berth. Children on the pontoons wear lifejackets. Swimming in the harbour is not allowed."),
        ("Winter", "Boats may stay afloat over winter. Check your lines after every gale; the office keeps a list of berth holders who will help each other."),
        ("Lifting out", "The crane lifts boats of up to eight tonnes. Book a lift at least a week ahead. Boats on the hard are kept on approved stands."),
        ("Fees", "Fees for the year are set by the harbour board in February and posted at the office. They are paid in full by 1 April, or in three parts by agreement."),
        ("Contacts", "Harbour office, 01632 960 935. Harbour master out of hours, 01632 960 936. Coastguard in an emergency, 999."),
    ]
    story = [Paragraph("Porthaven Harbour", ParagraphStyle("kicker", parent=small, textColor=ACCENT, fontName="Helvetica-Bold")), Paragraph("Handbook for Berth Holders", title), Spacer(1, 6 * mm)]
    for number, (head, text) in enumerate(sections):
        if number:
            story.append(PageBreak())
        story += [Paragraph(f"{number + 1}. {head}", heading), Paragraph(text, body), Spacer(1, 4 * mm)]
        story += [Paragraph(text, body) for _ in range(3)]
    doc.build(story, onFirstPage=fixed, onLaterPages=fixed)


def statement():
    # Opens only with its password, harbour, for the tool that takes it off.
    doc = document("Statement March 2026.pdf", "Statement, March 2026", password="harbour")
    rows = [
        ["Date", "Description", "Paid out", "Paid in", "Balance"],
        ["1 Mar", "Balance brought forward", "", "", "£2,416.20"],
        ["1 Mar", "Rent, Quayside Lettings", "£950.00", "", "£1,466.20"],
        ["4 Mar", "Porthaven Market", "£23.60", "", "£1,442.60"],
        ["9 Mar", "Ferry season ticket", "£64.00", "", "£1,378.60"],
        ["15 Mar", "Fernleaf Gardens, invoice 0142", "", "£1,877.28", "£3,255.88"],
        ["21 Mar", "Harbour Café", "£11.40", "", "£3,244.48"],
        ["28 Mar", "Electricity", "£58.75", "", "£3,185.73"],
    ]
    table = Table(rows, colWidths=[18 * mm, 66 * mm, 26 * mm, 26 * mm, 28 * mm])
    table.setStyle(
        TableStyle(
            [
                ("FONT", (0, 0), (-1, -1), "Helvetica", 9.5),
                ("FONT", (0, 0), (-1, 0), "Helvetica-Bold", 9.5),
                ("TEXTCOLOR", (0, 0), (-1, -1), INK),
                ("ALIGN", (2, 0), (-1, -1), "RIGHT"),
                ("LINEBELOW", (0, 0), (-1, 0), 1, ACCENT),
                ("LINEBELOW", (0, 1), (-1, -1), 0.5, LINE),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story = [
        Paragraph("Example Bank", ParagraphStyle("brand", parent=title, textColor=ACCENT)),
        Paragraph("Current account statement · 1 to 31 March 2026", small),
        Spacer(1, 10 * mm),
        table,
    ]
    doc.build(story, onFirstPage=fixed, onLaterPages=fixed)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    invoice()
    lease()
    report()
    handbook()
    statement()
    for name in ("Invoice 0142.pdf", "Lease 2026.pdf", "Quarterly report.pdf", "Harbour handbook.pdf", "Statement March 2026.pdf"):
        print(name)
