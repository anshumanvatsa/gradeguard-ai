"""
Grade Recipes — defines target values and process limits for each paper grade.
These are the "recipe constraints" required by the problem statement.
"""

RECIPES = {
    "A1": {
        "basis_weight": 80.0,      # g/m²
        "stock_flow": 1200.0,       # L/min
        "filler_flow": 150.0,       # L/min
        "steam_pressure": 4.5,      # bar
        "machine_speed": 900.0,     # m/min
        "moisture": 5.5,            # %
        "ash": 12.0,                # %
        "caliper": 110.0,           # µm
        "limits": {
            "basis_weight": (76.0, 84.0),
            "stock_flow": (1100.0, 1300.0),
            "filler_flow": (130.0, 170.0),
            "steam_pressure": (4.0, 5.0),
            "machine_speed": (850.0, 950.0),
            "moisture": (4.5, 6.5),
            "ash": (10.0, 14.0),
            "caliper": (105.0, 115.0),
        }
    },
    "A2": {
        "basis_weight": 90.0,
        "stock_flow": 1350.0,
        "filler_flow": 165.0,
        "steam_pressure": 4.8,
        "machine_speed": 860.0,
        "moisture": 5.8,
        "ash": 13.0,
        "caliper": 120.0,
        "limits": {
            "basis_weight": (85.5, 94.5),
            "stock_flow": (1250.0, 1450.0),
            "filler_flow": (145.0, 185.0),
            "steam_pressure": (4.3, 5.3),
            "machine_speed": (810.0, 910.0),
            "moisture": (4.8, 6.8),
            "ash": (11.0, 15.0),
            "caliper": (114.0, 126.0),
        }
    },
    "B1": {
        "basis_weight": 70.0,
        "stock_flow": 1050.0,
        "filler_flow": 130.0,
        "steam_pressure": 4.2,
        "machine_speed": 950.0,
        "moisture": 5.0,
        "ash": 10.0,
        "caliper": 95.0,
        "limits": {
            "basis_weight": (66.5, 73.5),
            "stock_flow": (950.0, 1150.0),
            "filler_flow": (110.0, 150.0),
            "steam_pressure": (3.7, 4.7),
            "machine_speed": (900.0, 1000.0),
            "moisture": (4.0, 6.0),
            "ash": (8.0, 12.0),
            "caliper": (90.0, 100.0),
        }
    },
    "B2": {
        "basis_weight": 60.0,
        "stock_flow": 900.0,
        "filler_flow": 110.0,
        "steam_pressure": 3.8,
        "machine_speed": 1020.0,
        "moisture": 4.5,
        "ash": 8.5,
        "caliper": 80.0,
        "limits": {
            "basis_weight": (57.0, 63.0),
            "stock_flow": (800.0, 1000.0),
            "filler_flow": (90.0, 130.0),
            "steam_pressure": (3.3, 4.3),
            "machine_speed": (970.0, 1070.0),
            "moisture": (3.5, 5.5),
            "ash": (6.5, 10.5),
            "caliper": (75.0, 85.0),
        }
    },
    "C1": {
        "basis_weight": 110.0,
        "stock_flow": 1600.0,
        "filler_flow": 200.0,
        "steam_pressure": 5.5,
        "machine_speed": 780.0,
        "moisture": 6.5,
        "ash": 15.0,
        "caliper": 140.0,
        "limits": {
            "basis_weight": (104.5, 115.5),
            "stock_flow": (1500.0, 1700.0),
            "filler_flow": (180.0, 220.0),
            "steam_pressure": (5.0, 6.0),
            "machine_speed": (730.0, 830.0),
            "moisture": (5.5, 7.5),
            "ash": (13.0, 17.0),
            "caliper": (133.0, 147.0),
        }
    },
    "C2": {
        "basis_weight": 120.0,
        "stock_flow": 1750.0,
        "filler_flow": 220.0,
        "steam_pressure": 5.8,
        "machine_speed": 740.0,
        "moisture": 7.0,
        "ash": 16.5,
        "caliper": 155.0,
        "limits": {
            "basis_weight": (114.0, 126.0),
            "stock_flow": (1650.0, 1850.0),
            "filler_flow": (200.0, 240.0),
            "steam_pressure": (5.3, 6.3),
            "machine_speed": (690.0, 790.0),
            "moisture": (6.0, 8.0),
            "ash": (14.5, 18.5),
            "caliper": (147.0, 163.0),
        }
    }
}

# All possible grade transitions for simulation
GRADE_PAIRS = [
    ("A1", "A2"), ("A1", "B1"), ("A1", "B2"), ("A1", "C1"),
    ("A2", "A1"), ("A2", "B1"), ("A2", "C1"), ("A2", "C2"),
    ("B1", "A1"), ("B1", "A2"), ("B1", "B2"), ("B1", "C1"),
    ("B2", "A1"), ("B2", "B1"), ("B2", "C1"),
    ("C1", "A1"), ("C1", "A2"), ("C1", "B1"), ("C1", "C2"),
    ("C2", "C1"), ("C2", "A1"), ("C2", "B1"),
]

PROCESS_VARS = [
    "stock_flow", "filler_flow", "steam_pressure",
    "machine_speed", "moisture", "ash", "caliper"
]
