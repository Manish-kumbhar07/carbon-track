"""ReportLab PDF disclosure builder for traceable Scope 3 shipments."""

from io import BytesIO

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas


def build_shipment_pdf(
    *,
    org_name: str,
    supplier_name: str,
    weight_tons: str,
    distance_km: str,
    transport_mode: str,
    vehicle_type: str,
    co2e: str,
    uncertainty: str,
    factor_version: str,
    data_source: str,
    verification_url: str,
    shipment_date: str,
    file_hash: str | None = None,
) -> bytes:
    """Generate a procurement-ready Scope 3 Category 4 & 9 PDF disclosure."""
    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    width, height = A4

    # Header band
    c.setFillColor(colors.HexColor('#0A0A0A'))
    c.rect(0, height - 34 * mm, width, 34 * mm, fill=1, stroke=0)

    c.setFillColor(colors.HexColor('#10B981'))
    c.setFont('Helvetica-Bold', 10)
    c.drawString(20 * mm, height - 13 * mm, 'CARBONTRACK · TRACEABLE SCOPE 3 DISCLOSURE')

    c.setFillColor(colors.white)
    c.setFont('Helvetica-Bold', 18)
    c.drawString(20 * mm, height - 23 * mm, org_name or 'Supplier Organization')

    # Metadata rows
    y = height - 50 * mm
    c.setFillColor(colors.HexColor('#111111'))
    c.setFont('Helvetica-Bold', 13)
    c.drawString(20 * mm, y, 'Shipment Emissions Statement')
    y -= 10 * mm

    rows = [
        ('Reporting Organization', org_name),
        ('Carrier / Supplier', supplier_name),
        ('Shipment Date', shipment_date),
        ('Cargo Weight', f'{weight_tons} metric tons'),
        ('Route Distance', f'{distance_km} km'),
        ('Transport Mode / Vehicle', f'{transport_mode} — {vehicle_type}'),
        ('Calculated Footprint', f'{co2e} kg CO2e (±{uncertainty}%)'),
        ('Emission Factor Version', factor_version),
        ('Data Provenance', data_source),
        ('Verification Hash (SHA-256)', file_hash or 'Manual entry (no attached receipt)'),
        ('Public Verification URL', verification_url),
    ]

    for label, val in rows:
        c.setFont('Helvetica-Bold', 9.5)
        c.setFillColor(colors.HexColor('#4B5563'))
        c.drawString(20 * mm, y, label)

        c.setFont('Helvetica', 10)
        c.setFillColor(colors.HexColor('#0A0A0A'))
        c.drawString(75 * mm, y, str(val)[:85])

        c.setStrokeColor(colors.HexColor('#E5E7EB'))
        c.line(20 * mm, y - 3 * mm, width - 20 * mm, y - 3 * mm)
        y -= 10 * mm

    # Disclaimer footer
    c.setFont('Helvetica-Oblique', 8.5)
    c.setFillColor(colors.HexColor('#6B7280'))
    c.drawString(
        20 * mm,
        22 * mm,
        'Disclaimer: Traceable Scope 3 Category 4 & 9 emissions disclosure calculated under GLEC v3 / ISO 14083.',
    )
    c.drawString(
        20 * mm,
        17 * mm,
        'This document is not a third-party certified ISO audit or assurance statement.',
    )

    c.showPage()
    c.save()
    return buf.getvalue()
