from collections import defaultdict
from time import monotonic
from ortools.sat.python import cp_model


STRATEGIES = ('stable', 'comfort', 'family', 'balanced')


def eligible(g, table):
    return not ((g.get('priority') == 'required' and table['zone'] != 'Warm')
                or (g.get('avoidDraft') and table['zone'] == 'Draught'))


def penalty(g, table):
    if not g['warm']:
        return 0
    return {'Warm': 0, 'Indoor': 2, 'Draught': 3}[table['zone']] * (4 if g.get('priority') == 'high' else 1)


def solve(data, seconds=5):
    start = monotonic()
    limit = data.get('maxMoves')
    if limit is not None and (type(limit) is not int or not 0 <= limit <= 400):
        raise ValueError('Choose a whole number from 0 to 400 for the move limit.')
    strategy = data.get('strategy', 'stable')
    if strategy not in STRATEGIES:
        raise ValueError('Unknown optimization strategy.')
    guests = data['guests']
    tables = {t['id']: t for t in data['tables']}
    prev = data.get('previousAssignments', {})
    if not tables or len(tables) != len(data['tables']):
        raise ValueError('Provide distinct tables.')
    ids = set()
    for g in guests:
        if not g['id']:
            raise ValueError('Guest ID cannot be empty.')
        if g['id'] in ids:
            raise ValueError(f"Duplicate guest ID {g['id']}. Give each guest a unique ID.")
        ids.add(g['id'])
    active = {g['id']: g for g in guests if g['confirmed']}
    groups = defaultdict(list)
    unit = {}
    for i, g in active.items():
        unit[i] = ('group', g['group']) if g['group'] else ('guest', i)
        groups[unit[i]].append(i)
    edges = set()
    for g in guests:
        for j in g['avoid']:
            if j == g['id']:
                raise ValueError(f"{g['name']} cannot exclude their own ID ({j}).")
            if j not in ids:
                raise ValueError(f"Unknown guest ID {j} in the exclusions for {g['name']}.")
            if j in active and g['id'] in active:
                edges.add((g['id'], j))

    def fail(issue):
        return dict(status='infeasible', issues=[issue])

    locked = {t for t, config in tables.items() if config.get('locked')}
    for t in locked:
        if any(i not in active for i, seat in prev.items() if seat == t):
            return fail(f'Unlock table {t} before removing or unconfirming its guests.')
    target = data.get('move')
    if target is not None:
        if not isinstance(target, dict) or target['id'] not in active or target['table'] not in tables:
            raise ValueError('Choose a seated guest and an existing table.')
        source, destination = prev.get(target['id']), target['table']
        if source in locked or destination in locked:
            return fail('Unlock both tables before moving guests.')
        moving = groups[unit[target['id']]]
        if len(moving) > tables[destination]['capacity']:
            return fail(f'Table {destination} cannot fit the mandatory group of {len(moving)}.')
        if sum(active[i]['access'] for i in moving) > tables[destination]['slots']:
            return fail(f'Table {destination} lacks accessible positions for this move.')
    n = len(active)
    capacity = sum(t['capacity'] for t in tables.values())
    slots = sum(t['slots'] for t in tables.values())
    required = sum(g['access'] for g in active.values())
    if n > capacity:
        return fail(f'{n} confirmed guests for {capacity} seats. Reduce confirmed RSVPs by {n-capacity}.')
    if required > slots:
        return fail(f'{required} accessible seats requested. Only {slots} are available.')
    for key, zones, label in [('priority', ('Warm',), 'warm'), ('avoidDraft', ('Warm','Indoor'), 'draught-free')]:
        demand = sum(g.get(key) == ('required' if key == 'priority' else True) for g in active.values())
        supply = sum(t['capacity'] for t in tables.values() if t['zone'] in zones)
        if demand > supply:
            return fail(f'{demand} guests require {label} seats. Only {supply} available. Add {demand-supply} suitable seats.')
    domains = {}
    for (kind, label), members in groups.items():
        size = len(members)
        needed = sum(active[i]['access'] for i in members)
        fitting = [t for t in tables.values() if t['capacity'] >= size]
        if not fitting:
            limit = max(t['capacity'] for t in tables.values())
            return fail(f'Group {label} has {size} guests. The largest table seats {limit}. Split the group.')
        available = max(t['slots'] for t in fitting)
        if needed > available:
            subject = f'Group {label}' if kind == 'group' else active[label]['name']
            return fail(f'{subject} needs {needed} accessible positions together. A suitable table has at most {available}.')

        allowed = [t for t in fitting if t['slots'] >= needed and all(eligible(active[i], t) for i in members)]
        domains[kind, label] = {t['id'] for t in allowed}
        if not allowed:
            subject = f'Group {label}' if kind == 'group' else active[members[0]]['name']
            return fail(f'{subject} needs a table matching both winter and access rules. Check the zone and accessible positions.')
    # With no pending constraints or preferences, all feasible placements
    # have zero cost. Avoid a large symmetric search for open seating.
    if not (prev or edges or target or locked) and all(
        len(v) == 1 for v in groups.values()
    ) and all(not (g['access'] or g['family'] or g['warm'] or g.get('avoidDraft')
                   or g.get('priority') == 'required') for g in active.values()):
        seats = (t for t, config in tables.items() for _ in range(config['capacity']))
        return dict(strategy=strategy, status='optimal', assignments=dict(zip(active, seats)),
                    elapsedMs=round((monotonic()-start)*1000))
    model = cp_model.CpModel()
    x = {}
    for u, members in groups.items():
        for t in tables:
            x[u,t] = model.new_bool_var('')
            if t not in domains[u]:
                model.add(x[u,t] == 0)
            if members[0] in prev:
                model.add_hint(x[u,t], int(prev[members[0]] == t))
        model.add_exactly_one(x[u,t] for t in tables)
    for t in locked:
        for i in active:
            model.add(x[unit[i],t] == int(prev.get(i) == t))
    if target:
        model.add(x[unit[target['id']],target['table']] == 1)
    for t, table in tables.items():
        model.add(sum(len(v)*x[u,t] for u,v in groups.items()) <= table['capacity'])
        model.add(sum(x[unit[i],t] for i,g in active.items() if g['access']) <= table['slots'])
        for i,j in edges:
            if unit[i] == unit[j]:
                return fail(f"{active[i]['name']} and {active[j]['name']} must sit together and apart. Review their rules.")
            model.add(x[unit[i],t]+x[unit[j],t] <= 1)

    moves = sum(1-x[unit[i],prev[i]] for i in active if prev.get(i) in tables)
    if limit is not None:
        model.add(moves <= limit)
    cold = sum(penalty(g, tab)*x[unit[i],t] for i,g in active.items() if g['warm']
               for t,tab in tables.items() if tab['zone'] != 'Warm')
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
    # The number of occupied family tables is bounded by n. The extra
    # one per family is constant, so minimizing this also minimizes splits.
    family = sum(splits)
    base, thermal = n+1, 12*n+1
    objective = {
        'stable': (moves*thermal + cold)*base + family,
        'comfort': (cold*base + moves)*base + family,
        'family': (family*thermal + cold)*base + moves,
        'balanced': 2*moves + cold + 3*family,
    }
    model.minimize(objective[strategy])
    engine = cp_model.CpSolver()
    engine.parameters.max_time_in_seconds = seconds
    engine.parameters.num_search_workers = 4
    result = engine.solve(model)
    if result == cp_model.INFEASIBLE:
        if limit is not None:
            return fail(f'No plan fits all rules within {limit} moves. Try a larger limit.')
        if locked:
            return fail('No plan fits the current rules and table locks. Review the locks and mandatory groups.')
        return fail('No arrangement satisfies all rules. Review groups, exclusions and accessible seats.')
    if result not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return dict(status='timeout', issues=['Search timed out. Retry or simplify the groups.'])
    a = {i: next(t for t in tables if engine.value(x[unit[i],t])) for i in active}
    valid = all(len({a[i] for i in v}) == 1 for v in groups.values())
    valid &= all(eligible(g, tables[a[i]]) for i,g in active.items())
    valid &= all(a[i] != a[j] for i,j in edges)
    for t, table in tables.items():
        seated = [active[i] for i in a if a[i] == t]
        valid &= len(seated) <= table['capacity'] and sum(g['access'] for g in seated) <= table['slots']
    valid &= all((a[i] == t) == (prev.get(i) == t) for t in locked for i in active)
    if target:
        valid &= a[target['id']] == target['table']
    if limit is not None:
        valid &= sum(a[i] != prev[i] for i in active if prev.get(i) in tables) <= limit
    if not valid:
        raise RuntimeError('Invalid assignment')
    return dict(strategy=strategy, status='optimal' if result == cp_model.OPTIMAL else 'feasible',
                assignments=a, elapsedMs=round((monotonic()-start)*1000))
