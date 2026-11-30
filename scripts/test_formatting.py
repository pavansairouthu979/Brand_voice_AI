import requests
import json
import time

login = requests.post('http://localhost:5000/api/auth/login', json={'email': 'demo@brandvoice.ai', 'password': 'password123'}).json()
token = login.get('token') or login.get('data', {}).get('token')
brand = login.get('brand') or login.get('data', {}).get('brand')
headers = {'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'}

# 1. Test LinkedIn
print('=' * 70)
print('TESTING LINKEDIN FORMATTING')
print('=' * 70)
li_res = requests.post('http://localhost:5000/api/content/generate', json={
    'brandId': brand.get('id'),
    'platform': 'LINKEDIN',
    'tone': 'Professional',
    'topic': 'U.S. Polo Assn. Men\'s Classic Cotton T-Shirt',
    'productDescription': '100% combed cotton, breathable, tagless collar, embroidered double horseman logo.',
    'cta': 'Explore Collection on Amazon'
}, headers=headers).json()

li_content = li_res.get('data', {}).get('content', '')
print('LINKEDIN OUTPUT:\n')
print(li_content)

# 2. Test Instagram
print('\n' + '=' * 70)
print('TESTING INSTAGRAM FORMATTING')
print('=' * 70)
ig_res = requests.post('http://localhost:5000/api/content/generate', json={
    'brandId': brand.get('id'),
    'platform': 'INSTAGRAM',
    'tone': 'Friendly',
    'topic': 'U.S. Polo Assn. Men\'s Classic Cotton T-Shirt',
    'productDescription': '100% combed cotton, breathable, tagless collar, embroidered double horseman logo.',
    'cta': 'Shop on Amazon'
}, headers=headers).json()

ig_content = ig_res.get('data', {}).get('content', '')
print('INSTAGRAM OUTPUT:\n')
print(ig_content)
