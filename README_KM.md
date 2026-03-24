# Web Pro — របៀប Deploy ងាយៗ

នេះជាវេបសាយដែលបង្ហាញ **Live XAUUSD Price ពី OANDA** និងធ្វើ **Analysis Auto** ដោយមិនមាន form ឲ្យអ្នកប្រើបញ្ចូល Account ID ឬ Token នៅលើ page ទេ។

## អ្វីដែលអ្នកត្រូវធ្វើតែម្ដង

អ្នកត្រូវដាក់ secret ២ យ៉ាងតែម្ដងនៅលើ platform deploy:

- `OANDA_ACCOUNT_ID`
- `OANDA_API_TOKEN`

បន្ទាប់ពី deploy រួច អ្នកបើក link website បានតែម្ដងលើ iPhone ដោយមិនចាំបាច់បំពេញអ្វីឡើយ។

## Deploy លឿនតាម Render

1. Upload folder នេះទៅ GitHub
2. ចូល Render
3. ជ្រើស deploy ពី GitHub repo
4. Render នឹងអាន `render.yaml` ដោយស្វ័យប្រវត្តិ
5. បញ្ចូល secrets ខាងក្រោម:
   - `OANDA_ACCOUNT_ID`
   - `OANDA_API_TOKEN`
6. ចុច Deploy

## តម្លៃដែលត្រូវដាក់

- `OANDA_ENV=practice` បើជា demo
- `OANDA_ENV=live` បើជា real
- `USER_TIMEZONE=Asia/Phnom_Penh`
- `INSTRUMENT=XAU_USD`

## ចំណាំសំខាន់

- កុំដាក់ token នៅក្នុង frontend
- កុំ commit token ទៅ GitHub
- token ត្រូវរក្សាទុកដូច password
