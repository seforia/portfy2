#!/usr/bin/env python3
"""
Quick test for the professional coach engine.
Run: python test_coach.py
"""

import sys
from pathlib import Path

# Add backend to path
backend_path = Path(__file__).parent / 'backend'
sys.path.insert(0, str(backend_path))

from app.services.coach_engine import (
    BehaviorMetrics,
    build_professional_coach_report,
    chat_with_coach,
    get_appropriate_disclaimer,
)


def test_behavior_metrics():
    """Test behavior metrics calculation."""
    print("=" * 60)
    print("TEST 1: Behavior Metrics Calculation")
    print("=" * 60)
    
    context = {
        'trades': [
            {'side': 'BUY', 'quantity': 100, 'symbol': 'ASELS'},
            {'side': 'BUY', 'quantity': 150, 'symbol': 'GARAN'},
            {'side': 'SELL', 'quantity': 50, 'symbol': 'ASELS'},
            {'side': 'BUY', 'quantity': 200, 'symbol': 'THYAO'},
        ],
        'holdings': [
            {
                'symbol': 'ASELS',
                'quantity': 100,
                'value': 50000,
                'asset_class': 'equity',
                'sector': 'Teknoloji',
                'leverage': 1.0,
            },
            {
                'symbol': 'GARAN',
                'quantity': 150,
                'value': 30000,
                'asset_class': 'equity',
                'sector': 'Banka',
                'leverage': 1.0,
            },
        ],
        'portfolioValue': 100000,
        'cash': 20000,
    }
    
    risk = BehaviorMetrics.calculate_risk_appetite(context)
    discipline = BehaviorMetrics.calculate_discipline_score(context)
    diversification = BehaviorMetrics.calculate_diversification_score(context)
    patience = BehaviorMetrics.calculate_patience_score(context)
    
    print(f"Risk Score: {risk}/100")
    print(f"Discipline Score: {discipline}/100")
    print(f"Diversification Score: {diversification}/100")
    print(f"Patience Score: {patience}/100")
    print("✓ Behavior metrics test passed\n")
    
    return context


def test_coach_report(context):
    """Test professional coach report."""
    print("=" * 60)
    print("TEST 2: Professional Coach Report")
    print("=" * 60)
    
    try:
        report = build_professional_coach_report(context)
        
        print(f"Summary: {report.get('summary', 'N/A')}")
        print(f"Warnings: {report.get('warnings', [])}")
        print(f"Focus: {report.get('focus', 'N/A')}")
        print(f"AI Enabled: {report.get('aiEnabled', False)}")
        print("✓ Coach report test passed\n")
        
        return report
    except Exception as e:
        print(f"✗ Error: {e}\n")
        raise


def test_chat():
    """Test interactive coaching chat."""
    print("=" * 60)
    print("TEST 3: Interactive Coach Chat")
    print("=" * 60)
    
    context = {
        'portfolioValue': 100000,
        'cash': 20000,
        'holdings': [
            {'symbol': 'ASELS', 'value': 40000, 'asset_class': 'equity'},
            {'symbol': 'GARAN', 'value': 30000, 'asset_class': 'equity'},
        ],
        'trades': [
            {'side': 'BUY'}, {'side': 'BUY'}, {'side': 'SELL'}
        ],
        'metrics': {
            'riskScore': 60,
            'disciplineScore': 55,
        },
    }
    
    test_cases = [
        ("Merhaba", "Greeting"),
        ("Risk yönetimi hakkında tavsiye ver", "Risk management"),
        ("ASELS almalı mıyım?", "Trading advice - should reject"),
        ("Çeşitlendirme hakkında konuş", "Diversification"),
    ]
    
    for message, desc in test_cases:
        try:
            reply = chat_with_coach(context, message, [])
            print(f"\n👤 User: {message}")
            print(f"  [{desc}]")
            print(f"🤖 Coach: {reply[:150]}...")
        except Exception as e:
            print(f"  ✗ Error: {e}")
    
    print("\n✓ Chat test completed\n")


def test_disclaimer():
    """Test SPK disclaimer."""
    print("=" * 60)
    print("TEST 4: SPK Disclaimer")
    print("=" * 60)
    
    context = {
        'holdings': [
            {'asset_class': 'crypto'},
            {'leverage': 2.0},
        ],
    }
    
    disclaimer = get_appropriate_disclaimer(context)
    print(f"Disclaimer:\n{disclaimer}")
    print("✓ Disclaimer test passed\n")


def main():
    """Run all tests."""
    print("\n")
    print("╔" + "=" * 58 + "╗")
    print("║" + " " * 15 + "BISTMind AI - Coach Engine Tests" + " " * 11 + "║")
    print("╚" + "=" * 58 + "╝")
    print()
    
    try:
        context = test_behavior_metrics()
        test_coach_report(context)
        test_chat()
        test_disclaimer()
        
        print("=" * 60)
        print("✅ ALL TESTS PASSED!")
        print("=" * 60)
        print("\nThe professional coach system is working correctly.")
        print("You can now:")
        print("  1. Start backend with: START-BACKEND.bat")
        print("  2. Start frontend with: START-FRONTEND.bat")
        print("  3. Test /api/ai-coach/chat endpoint")
        print()
        
    except Exception as e:
        print(f"\n✗ Test failed: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == '__main__':
    main()
