@echo off
echo Cleaning up PostgreSQL migrations for MySQL migration...
echo.

echo Removing old PostgreSQL migration directories...
if exist "prisma\migrations\20250820134412_testv1" rmdir /s /q "prisma\migrations\20250820134412_testv1"
if exist "prisma\migrations\20250822173011_remove_username_field" rmdir /s /q "prisma\migrations\20250822173011_remove_username_field"
if exist "prisma\migrations\20250822173637_add_phone_number" rmdir /s /q "prisma\migrations\20250822173637_add_phone_number"
if exist "prisma\migrations\20250823075232_user_table_rewrite" rmdir /s /q "prisma\migrations\20250823075232_user_table_rewrite"
if exist "prisma\migrations\20250824081000_add_supplier_rating" rmdir /s /q "prisma\migrations\20250824081000_add_supplier_rating"
if exist "prisma\migrations\20250824114117_refactor_customer_supplier_transporter_pk" rmdir /s /q "prisma\migrations\20250824114117_refactor_customer_supplier_transporter_pk"
if exist "prisma\migrations\20250824144116_refactor_customer_supplier_transporter_pk" rmdir /s /q "prisma\migrations\20250824144116_refactor_customer_supplier_transporter_pk"
if exist "prisma\migrations\20250825144145_add_dropoff_points" rmdir /s /q "prisma\migrations\20250825144145_add_dropoff_points"
if exist "prisma\migrations\20250825180412_add_product_categories" rmdir /s /q "prisma\migrations\20250825180412_add_product_categories"
if exist "prisma\migrations\20250825181954_simplify_customer_model" rmdir /s /q "prisma\migrations\20250825181954_simplify_customer_model"
if exist "prisma\migrations\20250825190000_cart_structure_update" rmdir /s /q "prisma\migrations\20250825190000_cart_structure_update"
if exist "prisma\migrations\20250830000000_add_payment_mode" rmdir /s /q "prisma\migrations\20250830000000_add_payment_mode"
if exist "prisma\migrations\20250830113710_add_notice_model" rmdir /s /q "prisma\migrations\20250830113710_add_notice_model"
if exist "prisma\migrations\20250831102431_add_verification_id_to_otp" rmdir /s /q "prisma\migrations\20250831102431_add_verification_id_to_otp"

echo.
echo Migration cleanup complete!
echo.
echo Next steps:
echo 1. Update your DATABASE_URL in .env file with MySQL connection string
echo 2. Run: npx prisma migrate dev --name init_mysql
echo 3. Run: npx prisma generate
echo.
echo See MYSQL_MIGRATION_GUIDE.md for detailed instructions.
echo.
pause