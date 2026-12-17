"""Pure deterministic emissions calculation helpers."""

from decimal import Decimal, ROUND_HALF_UP


def calculate_emissions(weight_tons, distance_km, factor) -> dict:
    """Calculate kg CO2e and standard ±12% uncertainty using Decimal arithmetic."""
    w = Decimal(str(weight_tons))
    d = Decimal(str(distance_km))
    f = Decimal(str(factor))
    co2e = (w * d * f).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    return {
        'co2e': float(co2e),
        'co2e_decimal': co2e,
        'uncertainty': 12.0,
    }
