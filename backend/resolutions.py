"""Bounded, opt-in counterproposals. Preserve the failed input unchanged."""
from collections import defaultdict
from time import monotonic
from solver import solve


def candidates(data):
    guests = data['guests']
    tables = data['tables']
    active = [g for g in guests if g['confirmed']]
    prev = data.get('previousAssignments', {})
    groups = defaultdict(list)
    for g in active:
        if g['group']:
            groups[g['group']].append(g)
    # Try unlocking only one table. Never alter access or thermal requirements.
    for t in tables:
        if t.get('locked') and (data.get('move') or len(active) > len(prev)
                               or any(v == t['id'] for v in prev.values())):
            yield f"Unlock table {t['id']} for this plan", guests, [
                dict(v, locked=False) if t == v else v for v in tables]
    used = {g['group'] for g in guests}
    for name, members in groups.items():
        ids = {g['id'] for g in members}
        conflicts = [(g, j) for g in members for j in g['avoid'] if j in ids]
        if conflicts:
            g, j = conflicts[0]
            for target in (j, g['id']):
                person = next(m for m in members if m['id'] == target)
                yield f"Remove {person['name']} (#{target}) from group {name} and keep the separation", [
                    dict(v, group='') if v['id'] == target else v for v in guests], tables
        if len(members) < 2 or any(t['capacity'] >= len(members) and
                                   t['slots'] >= sum(g['access'] for g in members) for t in tables):
            continue
        # Alternate guests requiring access across the proposed groups.
        ordered = sorted(members, key=lambda g: not g['access'])
        right = {g['id'] for g in ordered[1::2]}
        new = name[:110] + '-B'
        while new in used:
            new += 'B'
        if len(new) <= 128:
            yield f"Split group {name} into {name} ({len(members)-len(right)}) and {new} ({len(right)})", [
                dict(v, group=new) if v['id'] in right else v for v in guests], tables


def options(data):
    start = monotonic()
    proposals = []
    for i, (label, guests, tables) in enumerate(candidates(data)):
        if i >= 4 or len(proposals) >= 2 or monotonic()-start > 2.5:
            break
        result = solve(dict(data, guests=guests, tables=tables), seconds=1)
        if 'assignments' in result:
            proposals.append(dict(label=label, guests=guests, tables=tables, **result))
    return proposals
