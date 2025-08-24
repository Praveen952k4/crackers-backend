import unittest
import requests
import json
import random
import string

class TestAuthAPI(unittest.TestCase):
    BASE_URL = "http://localhost:5000/api"
    
    def generate_random_phone(self):
        return f"+91{''.join(random.choices(string.digits, k=10))}"
    
    def generate_test_user(self, role):
        phone = self.generate_random_phone()
        return {
            "name": f"Test {role.capitalize()}",
            "phoneNumber": phone,
            "password": "Test@123",
            "role": role,
            "email": f"test_{role}_{phone}@example.com"
        }

    def test_register_and_login_all_roles(self):
        roles = ["customer", "supplier", "admin", "transporter"]
        
        for role in roles:
            with self.subTest(role=role):
                # 1. Register user
                user_data = self.generate_test_user(role)
                register_response = requests.post(
                    f"{self.BASE_URL}/auth/register",
                    json=user_data
                )
                self.assertEqual(register_response.status_code, 201)
                
                # 2. Request OTP
                otp_response = requests.post(
                    f"{self.BASE_URL}/auth/request-otp",
                    json={"phoneNumber": user_data["phoneNumber"]}
                )
                self.assertEqual(otp_response.status_code, 200)
                
                # Note: In a real scenario, we'd need to get the OTP from the database
                # For testing, we know it's "123456" as set in development
                
                # 3. Verify OTP and complete registration
                verify_response = requests.post(
                    f"{self.BASE_URL}/auth/verify-otp",
                    json={
                        "phoneNumber": user_data["phoneNumber"],
                        "otp": "123456"
                    }
                )
                self.assertEqual(verify_response.status_code, 200)
                self.assertIn("token", verify_response.json())
                
                # 4. Try logging in
                login_response = requests.post(
                    f"{self.BASE_URL}/auth/login",
                    json={
                        "phoneNumber": user_data["phoneNumber"],
                        "password": user_data["password"]
                    }
                )
                self.assertEqual(login_response.status_code, 200)
                self.assertIn("token", login_response.json())
                
                # 5. Verify user profile
                token = login_response.json()["token"]
                profile_response = requests.get(
                    f"{self.BASE_URL}/account/me",
                    headers={"Authorization": f"Bearer {token}"}
                )
                self.assertEqual(profile_response.status_code, 200)
                profile_data = profile_response.json()
                self.assertEqual(profile_data["role"], role)
                self.assertEqual(profile_data["phoneNumber"], user_data["phoneNumber"])

    def test_invalid_login(self):
        # Test login with non-existent user
        login_response = requests.post(
            f"{self.BASE_URL}/auth/login",
            json={
                "phoneNumber": "+919999999999",
                "password": "wrongpassword"
            }
        )
        self.assertEqual(login_response.status_code, 401)

if __name__ == "__main__":
    unittest.main(verbosity=2)