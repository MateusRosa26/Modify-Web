#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Marketplace Layout Pro Search - Search engine for marketplace layout patterns
Usage: python search.py "<query>" [--page <page>] [--component <component>] [--max-results 5]

Pages: homepage, plp, pdp, store, search, cart
Components: product-card, header, filter, navigation, banner, grid, skeleton, etc.
"""

import argparse
import csv
import sys
import io
import os
from math import log

# Force UTF-8
if sys.stdout.encoding and sys.stdout.encoding.lower() != 'utf-8':
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')

def load_csv(filename):
    """Load CSV file and return list of dicts"""
    filepath = os.path.join(DATA_DIR, filename)
    if not os.path.exists(filepath):
        return []
    with open(filepath, 'r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        return list(reader)

def bm25_score(query_terms, doc_text, avg_dl, k1=1.5, b=0.75):
    """Simple BM25 scoring"""
    doc_terms = doc_text.lower().split()
    dl = len(doc_terms)
    score = 0
    for term in query_terms:
        tf = doc_terms.count(term)
        if tf > 0:
            idf = log(1 + 1)  # simplified
            numerator = tf * (k1 + 1)
            denominator = tf + k1 * (1 - b + b * dl / max(avg_dl, 1))
            score += idf * numerator / denominator
    return score

def search_patterns(query, page_filter=None, component_filter=None, max_results=5):
    """Search tailwind patterns"""
    patterns = load_csv('tailwind-patterns.csv')
    if not patterns:
        return {"error": "tailwind-patterns.csv not found"}

    query_terms = query.lower().split()
    results = []

    for row in patterns:
        text = ' '.join(row.values()).lower()

        # Apply filters
        if page_filter and page_filter.lower() not in text:
            continue
        if component_filter and component_filter.lower() not in row.get('component', '').lower():
            continue

        avg_dl = sum(len(' '.join(r.values()).split()) for r in patterns) / len(patterns)
        score = bm25_score(query_terms, text, avg_dl)

        if score > 0:
            results.append({**row, '_score': score})

    results.sort(key=lambda x: x['_score'], reverse=True)
    return results[:max_results]

def search_blueprints(query, page_filter=None, max_results=5):
    """Search page blueprints"""
    blueprints = load_csv('page-blueprints.csv')
    if not blueprints:
        return {"error": "page-blueprints.csv not found"}

    query_terms = query.lower().split()
    results = []

    for row in blueprints:
        text = ' '.join(row.values()).lower()

        if page_filter and page_filter.lower() != row.get('page', '').lower():
            continue

        avg_dl = sum(len(' '.join(r.values()).split()) for r in blueprints) / len(blueprints)
        score = bm25_score(query_terms, text, avg_dl)

        if score > 0:
            results.append({**row, '_score': score})

    results.sort(key=lambda x: x['_score'], reverse=True)
    return results[:max_results]

def format_pattern(p):
    """Format a single pattern result"""
    lines = [f"### {p.get('component', 'unknown')} — {p.get('pattern', '')}"]
    if p.get('classes'):
        lines.append(f"```\n{p['classes']}\n```")
    if p.get('breakpoints'):
        lines.append(f"**Breakpoints:** {p['breakpoints']}")
    if p.get('notes'):
        lines.append(f"**Notes:** {p['notes']}")
    return '\n'.join(lines)

def format_blueprint(b):
    """Format a single blueprint result"""
    lines = [f"### [{b.get('page','').upper()}] {b.get('section', '')} (order: {b.get('order', '?')})"]
    lines.append(f"- **Desktop:** {b.get('desktop_layout', 'N/A')}")
    lines.append(f"- **Mobile:** {b.get('mobile_layout', 'N/A')}")
    lines.append(f"- **Height:** {b.get('height_desktop', 'auto')} / {b.get('height_mobile', 'auto')}")
    lines.append(f"- **Priority:** {b.get('priority', 'N/A')} | **Role:** {b.get('conversion_role', 'N/A')}")
    return '\n'.join(lines)

def main():
    parser = argparse.ArgumentParser(description='Marketplace Layout Pro Search')
    parser.add_argument('query', help='Search query')
    parser.add_argument('--page', help='Filter by page (homepage, plp, pdp, store, search, cart)')
    parser.add_argument('--component', help='Filter by component name')
    parser.add_argument('--max-results', type=int, default=5, help='Max results per source')
    parser.add_argument('--source', choices=['patterns', 'blueprints', 'all'], default='all')
    args = parser.parse_args()

    output = [f"## Marketplace Layout Pro — Search Results\n**Query:** {args.query}"]

    if args.page:
        output.append(f"**Page filter:** {args.page}")

    if args.source in ('patterns', 'all'):
        patterns = search_patterns(args.query, args.page, args.component, args.max_results)
        if isinstance(patterns, dict) and 'error' in patterns:
            output.append(f"\n### Patterns: {patterns['error']}")
        elif patterns:
            output.append(f"\n## Tailwind Patterns ({len(patterns)} results)")
            for p in patterns:
                output.append(format_pattern(p))
        else:
            output.append("\n### Patterns: No matches")

    if args.source in ('blueprints', 'all'):
        blueprints = search_blueprints(args.query, args.page, args.max_results)
        if isinstance(blueprints, dict) and 'error' in blueprints:
            output.append(f"\n### Blueprints: {blueprints['error']}")
        elif blueprints:
            output.append(f"\n## Page Blueprints ({len(blueprints)} results)")
            for b in blueprints:
                output.append(format_blueprint(b))
        else:
            output.append("\n### Blueprints: No matches")

    print('\n'.join(output))

if __name__ == '__main__':
    main()
