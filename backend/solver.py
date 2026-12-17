from collections import defaultdict
from time import monotonic
from ortools.sat.python import cp_model


def solve(data, seconds=5):
    start = monotonic()
    guests = data['guests']
    tables = {t['id']: t for t in data['tables']}
    prev = data.get('previousAssignments', {})
    if not tables or len(tables) != len(data['tables']):
        raise ValueError('Provide distinct tables.')
    ids = {g['id'] for g in guests}
    if len(ids) != len(guests) or '' in ids:
        raise ValueError('Each guest needs a unique ID.')
    active = {g['id']: g for g in guests if g['confirmed']}
    groups = defaultdict(list)
    unit = {}
    for i, g in active.items():
        unit[i] = ('group', g['group']) if g['group'] else ('guest', i)
        groups[unit[i]].append(i)
    edges = set()
    for g in guests:
        for j in g['avoid']:
            if j not in ids or j == g['id']:
                raise ValueError(f"Check exclusion for {g['name']}.")
            if j in active and g['id'] in active:
                edges.add((g['id'], j))

    def fail(issue):
        return dict(status='infeasible', issues=[issue])

    n = len(active)
    if n > sum(t['capacity'] for t in tables.values()):
        return fail('More confirmed guests than seats. Add capacity or review RSVPs.')
    if sum(g['access'] for g in active.values()) > sum(t['slots'] for t in tables.values()):
        return fail('More accessible seats are needed.')

    model = cp_model.CpModel()
    x = {}
    for u, members in groups.items():
        for t in tables:
            x[u,t] = model.new_bool_var('')
            if members[0] in prev:
                model.add_hint(x[u,t], int(prev[members[0]] == t))
        model.add_exactly_one(x[u,t] for t in tables)
    for t, table in tables.items():
        model.add(sum(len(v)*x[u,t] for u,v in groups.items()) <= table['capacity'])
        model.add(sum(x[unit[i],t] for i,g in active.items() if g['access']) <= table['slots'])
        for i,j in edges:
            if unit[i] == unit[j]:
                return fail(f"{active[i]['name']} and {active[j]['name']} must sit together and apart. Review their rules.")
            model.add(x[unit[i],t]+x[unit[j],t] <= 1)

    moves = sum(1-x[unit[i],prev[i]] for i in active if prev.get(i) in tables)
    cold = sum(x[unit[i],t] for i,g in active.items() if g['warm']
               for t in tables if tables[t]['zone'] != 'Warm')
    families = defaultdict(set)
    for i,g in active.items():
        if g['family']:
            families[g['family']].add(unit[i])
    splits = []
    for units in families.values():
        if len(units) > 1:
            for t in tables:
                used = model.new_bool_var('')
                model.add_max_equality(used, [x[u,t] for u in units])
                splits.append(used)
    model.minimize(moves*(n+1)**2 + cold*(n+1) + sum(splits))
    engine = cp_model.CpSolver()
    engine.parameters.max_time_in_seconds = seconds
    engine.parameters.num_search_workers = 4
    result = engine.solve(model)
    if result == cp_model.INFEASIBLE:
        return fail('No arrangement satisfies all rules. Review groups, exclusions and accessible seats.')
    if result not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return dict(status='timeout', issues=['Search timed out. Retry or simplify the groups.'])
    a = {i: next(t for t in tables if engine.value(x[unit[i],t])) for i in active}
    valid = all(len({a[i] for i in v}) == 1 for v in groups.values())
    valid &= all(a[i] != a[j] for i,j in edges)
    for t, table in tables.items():
        seated = [active[i] for i in a if a[i] == t]
        valid &= len(seated) <= table['capacity'] and sum(g['access'] for g in seated) <= table['slots']
    if not valid:
        raise RuntimeError('Invalid assignment')
    return dict(status='optimal' if result == cp_model.OPTIMAL else 'feasible',
                assignments=a, elapsedMs=round((monotonic()-start)*1000))
