import json
from pathlib import Path
names = 'Aarav Mira Kabir Ishaan Sanya Nikhil Priya Veer Kiran Anya Rohan Zoya Ravi Dhruv Dev Aditi Tara Jai Neha Kunal'.split()
families = 'Kapoor Mehta Sharma Jain Gupta Singh Iyer Bose Das Rao Nair Shah Patel Agarwal Anand Mishra Reddy Joshi Sinha Khanna'.split()
tables, guests, previous = [], [], {}
for k in range(40):
    t = str(k+1)
    tables.append(dict(id=t, capacity=10, slots=2 if k%4==0 else 0,
                       zone='Warm' if k<12 else 'Indoor' if k<32 else 'Draught'))
    for j in range(9 if k<4 else 10):
        i = str(len(guests)+1)
        f = k*2+j//5
        group = str(f) if k>=4 or j<5 else ''
        guests.append(dict(id=i, name=names[(f//20)*5+j%5]+' '+families[f%20],
                           confirmed=True, family=group, group=group, warm=k<12,
                           access=k%4==0 and j==0, avoid=['10'] if i=='1' else []))
        if k < 12 and j == 0:
            guests[-1].update(priority='required' if k in (1, 5) else 'high', avoidDraft=True)
        if k == 0 and j == 5:
            guests[-1].update(priority='high')
        previous[i]=t
for name in ['Riya','Vikram','Arya','Leela']:
    guests.append(dict(id=str(len(guests)+1),name=name+' Malhotra',family='M',group='M',
                       confirmed=False, access=False,warm=True,avoid=[]))
(Path(__file__).parents[1]/'frontend/public/demo.json').write_text(json.dumps(dict(
    guests=guests,tables=tables,previousAssignments=previous),indent=2))
