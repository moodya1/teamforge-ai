"""
Comprehensive API test for Digital Employee backend - Multi-tenant SaaS iteration.
Tests: Auth (register/login/me), Multi-tenancy (workspace isolation), Business Profile grounding, Public front door.
"""
import requests
import sys
import json
import uuid

# Public endpoint
BASE_URL = "https://ai-colleague-2.preview.emergentagent.com/api"
HEALTH_URL = "https://ai-colleague-2.preview.emergentagent.com/health"
HEALTH_URL_INTERNAL = "http://localhost:8001/health"

class APITester:
    def __init__(self):
        self.tests_run = 0
        self.tests_passed = 0
        self.results = []
        self.token = None
        self.workspace_id = None
        self.workspace_slug = None
        
    def headers(self, auth=True, workspace=True):
        """Build headers with optional auth and workspace"""
        h = {'Content-Type': 'application/json'}
        if auth and self.token:
            h['Authorization'] = f'Bearer {self.token}'
        if workspace and self.workspace_id:
            h['X-Workspace-Id'] = self.workspace_id
        return h
        
    def test(self, name, method, endpoint, expected_status, data=None, auth=True, workspace=True, params=None):
        """Run a single API test"""
        url = f"{BASE_URL}{endpoint}"
        headers = self.headers(auth=auth, workspace=workspace)
        
        self.tests_run += 1
        print(f"\n🔍 Test {self.tests_run}: {name}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params, timeout=15)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=15)
            elif method == 'PATCH':
                response = requests.patch(url, json=data, headers=headers, timeout=15)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=15)
            
            success = response.status_code == expected_status
            
            if success:
                self.tests_passed += 1
                print(f"✅ PASS - Status: {response.status_code}")
                try:
                    return True, response.json()
                except Exception:
                    return True, {}
            else:
                print(f"❌ FAIL - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    print(f"   Error: {error_detail}")
                except Exception:
                    print(f"   Response: {response.text[:200]}")
                return False, {}
                
        except Exception as e:
            print(f"❌ FAIL - Exception: {str(e)}")
            return False, {}
        finally:
            result = {"test": name, "status": "PASS" if success else "FAIL", "code": response.status_code if 'response' in locals() else None}
            self.results.append(result)
    
    def print_summary(self):
        print(f"\n{'='*60}")
        print(f"📊 TEST SUMMARY")
        print(f"{'='*60}")
        print(f"Total Tests: {self.tests_run}")
        print(f"Passed: {self.tests_passed}")
        print(f"Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%")
        print(f"{'='*60}\n")


def main():
    tester = APITester()
    
    print("="*60)
    print("🚀 Digital Employee Backend API Tests - Multi-Tenant SaaS")
    print("="*60)
    
    # ========== HEALTH CHECK TESTS (NEW - for Kubernetes deployment) ==========
    print("\n" + "="*60)
    print("🏥 HEALTH CHECK ENDPOINT (Kubernetes liveness/readiness)")
    print("="*60)
    
    # Test 1: GET /health (unprefixed, no auth, no MongoDB dependency) - INTERNAL
    import time
    print(f"\n🔍 Test {tester.tests_run + 1}: GET /health (internal backend port 8001)")
    tester.tests_run += 1
    
    try:
        start_time = time.time()
        response = requests.get(HEALTH_URL_INTERNAL, timeout=5)
        elapsed = time.time() - start_time
        
        if response.status_code == 200:
            try:
                data = response.json()
                if data.get('status') == 'ok':
                    tester.tests_passed += 1
                    print(f"✅ PASS - Status: {response.status_code}")
                    print(f"   Response: {data}")
                    print(f"   Response time: {elapsed:.3f}s")
                    if elapsed < 1.0:
                        print(f"   ✓ Fast response (< 1s) - no MongoDB dependency")
                    else:
                        print(f"   ⚠ Slow response (>= 1s)")
                    tester.results.append({"test": "GET /health (internal)", "status": "PASS", "code": 200, "time": elapsed})
                else:
                    print(f"❌ FAIL - Expected {{'status':'ok'}}, got {data}")
                    tester.results.append({"test": "GET /health (internal)", "status": "FAIL", "code": 200})
            except Exception as e:
                print(f"❌ FAIL - Invalid JSON response: {e}")
                tester.results.append({"test": "GET /health (internal)", "status": "FAIL", "code": 200})
        else:
            print(f"❌ FAIL - Expected 200, got {response.status_code}")
            tester.results.append({"test": "GET /health (internal)", "status": "FAIL", "code": response.status_code})
    except Exception as e:
        print(f"❌ FAIL - Exception: {str(e)}")
        tester.results.append({"test": "GET /health (internal)", "status": "FAIL", "error": str(e)})
    
    # Test 1b: GET /health (public URL) - Check if ingress is configured
    print(f"\n🔍 Test {tester.tests_run + 1}: GET /health (public URL - ingress check)")
    tester.tests_run += 1
    
    try:
        response = requests.get(HEALTH_URL, timeout=5)
        if response.status_code == 200:
            try:
                data = response.json()
                if data.get('status') == 'ok':
                    tester.tests_passed += 1
                    print(f"✅ PASS - Ingress correctly routes /health to backend")
                    tester.results.append({"test": "GET /health (public)", "status": "PASS", "code": 200})
                else:
                    print(f"⚠️  WARN - /health returns HTML (frontend), not JSON (backend)")
                    print(f"   This means Kubernetes ingress is NOT routing /health to backend port 8001")
                    print(f"   Ingress needs to be updated to route /health to backend (like /api/*)")
                    tester.results.append({"test": "GET /health (public)", "status": "WARN", "code": 200, "note": "Ingress not configured"})
            except Exception:
                print(f"⚠️  WARN - /health returns HTML (frontend), not JSON (backend)")
                print(f"   This means Kubernetes ingress is NOT routing /health to backend port 8001")
                print(f"   Ingress needs to be updated to route /health to backend (like /api/*)")
                tester.results.append({"test": "GET /health (public)", "status": "WARN", "code": 200, "note": "Ingress not configured"})
        else:
            print(f"❌ FAIL - Expected 200, got {response.status_code}")
            tester.results.append({"test": "GET /health (public)", "status": "FAIL", "code": response.status_code})
    except Exception as e:
        print(f"❌ FAIL - Exception: {str(e)}")
        tester.results.append({"test": "GET /health (public)", "status": "FAIL", "error": str(e)})
    
    # Test 2: GET /api/ (root API endpoint - regression check)
    success, api_root = tester.test(
        "GET /api/ (root API endpoint)",
        "GET", "/", 200,
        auth=False, workspace=False
    )
    
    if success and api_root:
        print(f"   Response: {api_root}")
    
    # ========== AUTH TESTS ==========
    print("\n" + "="*60)
    print("🔐 AUTH ENDPOINTS")
    print("="*60)
    
    # Test 3: Register new user (creates user + default workspace)
    test_email = f"test_{uuid.uuid4().hex[:8]}@example.com"
    test_password = "testpass123"
    success, register_data = tester.test(
        "POST /api/auth/register",
        "POST", "/auth/register", 200,
        data={"email": test_email, "password": test_password, "name": "Test User", "business_name": "Test Business"},
        auth=False, workspace=False
    )
    
    if success and register_data:
        tester.token = register_data.get('token')
        user = register_data.get('user')
        workspace = register_data.get('workspace')
        tester.workspace_id = workspace.get('id') if workspace else None
        tester.workspace_slug = workspace.get('slug') if workspace else None
        print(f"   Token: {tester.token[:20]}...")
        print(f"   User: {user.get('email')} (id: {user.get('id')})")
        print(f"   Workspace: {workspace.get('name')} (id: {tester.workspace_id}, slug: {tester.workspace_slug})")
    
    # Test 4: Login with admin credentials (optional - only if SEED_DEMO_ADMIN=true)
    admin_token = None
    admin_workspace_id = None
    print(f"\n🔍 Test {tester.tests_run + 1}: POST /api/auth/login (admin - optional)")
    tester.tests_run += 1
    
    try:
        response = requests.post(
            f"{BASE_URL}/auth/login",
            json={"email": "admin@demo.com", "password": "admin123"},
            headers={'Content-Type': 'application/json'},
            timeout=15
        )
        
        if response.status_code == 200:
            tester.tests_passed += 1
            print(f"✅ PASS - Status: {response.status_code}")
            login_data = response.json()
            admin_token = login_data.get('token')
            admin_user = login_data.get('user')
            print(f"   Admin token: {admin_token[:20]}...")
            print(f"   Admin user: {admin_user.get('email')}")
            tester.results.append({"test": "Admin login", "status": "PASS", "code": 200})
            
            # Get admin's workspaces
            temp_token = tester.token
            tester.token = admin_token
            success, admin_workspaces = tester.test(
                "GET /api/workspaces (admin)",
                "GET", "/workspaces", 200,
                workspace=False
            )
            if success and admin_workspaces:
                admin_workspace_id = admin_workspaces[0].get('id')
                print(f"   Admin workspace: {admin_workspaces[0].get('name')} (id: {admin_workspace_id})")
            tester.token = temp_token
        else:
            print(f"⚠️  SKIP - Admin login failed (SEED_DEMO_ADMIN not enabled)")
            print(f"   This is expected if SEED_DEMO_ADMIN env var is not set to 'true'")
            print(f"   In production, users self-register via /api/auth/register")
            tester.results.append({"test": "Admin login", "status": "SKIP", "code": response.status_code, "note": "SEED_DEMO_ADMIN not enabled"})
    except Exception as e:
        print(f"⚠️  SKIP - Exception: {str(e)}")
        tester.results.append({"test": "Admin login", "status": "SKIP", "error": str(e)})
    
    # Test 5: GET /api/auth/me (with Bearer token)
    success, me_data = tester.test(
        "GET /api/auth/me",
        "GET", "/auth/me", 200,
        workspace=False
    )
    
    if success and me_data:
        print(f"   Current user: {me_data.get('user', {}).get('email')}")
    
    # Test 6: Protected endpoint without token (should return 401)
    temp_token = tester.token
    tester.token = None
    success, _ = tester.test(
        "GET /api/employees (no auth - should 401)",
        "GET", "/employees", 401,
        auth=False, workspace=False
    )
    tester.token = temp_token
    
    if success:
        print("   ✓ Correctly returned 401 without Bearer token")
    
    # ========== MULTI-TENANCY TESTS ==========
    print("\n" + "="*60)
    print("🏢 MULTI-TENANCY (Workspace Isolation)")
    print("="*60)
    
    # Test 7: Create employee in workspace 1
    emp1_id = None
    success, emp1 = tester.test(
        "POST /api/employees (workspace 1)",
        "POST", "/employees", 200,
        data={"name": "Alice", "role": "Sales Rep", "tone": "friendly", "expertise": ["Sales"]}
    )
    
    if success and emp1:
        emp1_id = emp1.get('id')
        print(f"   Created employee in workspace 1: {emp1_id}")
    
    # Test 8: Create thread in workspace 1
    thread1_id = None
    if emp1_id:
        success, thread1 = tester.test(
            "POST /api/threads (workspace 1)",
            "POST", "/threads", 200,
            data={"employee_id": emp1_id, "title": "Workspace 1 Thread"}
        )
        
        if success and thread1:
            thread1_id = thread1.get('id')
            print(f"   Created thread in workspace 1: {thread1_id}")
    
    # Test 9: Create memory in workspace 1
    memory1_id = None
    success, memory1 = tester.test(
        "POST /api/memories (workspace 1)",
        "POST", "/memories", 200,
        data={"content": "Workspace 1 secret data", "category": "Test"}
    )
    
    if success and memory1:
        memory1_id = memory1.get('id')
        print(f"   Created memory in workspace 1: {memory1_id}")
    
    # Test 10: Create SECOND workspace
    workspace2_id = None
    success, workspace2 = tester.test(
        "POST /api/workspaces (create second workspace)",
        "POST", "/workspaces", 200,
        data={"name": "Second Workspace"},
        workspace=False
    )
    
    if success and workspace2:
        workspace2_id = workspace2.get('id')
        print(f"   Created workspace 2: {workspace2_id}")
        
        # Switch to workspace 2
        original_ws = tester.workspace_id
        tester.workspace_id = workspace2_id
        
        # Test 11: List employees in workspace 2 (should be empty)
        success, emp2_list = tester.test(
            "GET /api/employees (workspace 2 - should be empty)",
            "GET", "/employees", 200
        )
        
        if success:
            if len(emp2_list) == 0:
                print("   ✓ Workspace 2 has no employees (correct isolation)")
            else:
                print(f"   ❌ Workspace 2 has {len(emp2_list)} employees (DATA BLEED!)")
        
        # Test 12: List threads in workspace 2 (should be empty)
        success, thread2_list = tester.test(
            "GET /api/threads (workspace 2 - should be empty)",
            "GET", "/threads", 200
        )
        
        if success:
            if len(thread2_list) == 0:
                print("   ✓ Workspace 2 has no threads (correct isolation)")
            else:
                print(f"   ❌ Workspace 2 has {len(thread2_list)} threads (DATA BLEED!)")
        
        # Test 13: List memories in workspace 2 (should be empty)
        success, memory2_list = tester.test(
            "GET /api/memories (workspace 2 - should be empty)",
            "GET", "/memories", 200
        )
        
        if success:
            if len(memory2_list) == 0:
                print("   ✓ Workspace 2 has no memories (correct isolation)")
            else:
                print(f"   ❌ Workspace 2 has {len(memory2_list)} memories (DATA BLEED!)")
        
        # Switch back to workspace 1
        tester.workspace_id = original_ws
    
    # ========== WORKSPACE SETTINGS TESTS ==========
    print("\n" + "="*60)
    print("⚙️ WORKSPACE SETTINGS")
    print("="*60)
    
    # Test 14: PATCH workspace (update name, branding, business_profile)
    success, updated_ws = tester.test(
        "PATCH /api/workspaces/{id} (update settings)",
        "PATCH", f"/workspaces/{tester.workspace_id}", 200,
        data={
            "name": "Updated Test Business",
            "branding": {
                "logo_url": "https://example.com/logo.png",
                "primary_color": "#FF5733",
                "accent_color": "#33FF57"
            },
            "business_profile": {
                "mission": "To provide excellent coffee subscriptions",
                "vision": "A world where everyone has great coffee",
                "values": ["Quality", "Sustainability", "Customer Focus"],
                "services": ["Coffee subscriptions", "Barista training", "Equipment sales"],
                "about": "We are a premium coffee subscription service",
                "industry": "Food & Beverage"
            }
        },
        workspace=False
    )
    
    if success and updated_ws:
        print(f"   Updated workspace name: {updated_ws.get('name')}")
        bp = updated_ws.get('business_profile', {})
        print(f"   Mission: {bp.get('mission')}")
        print(f"   Services: {bp.get('services')}")
    
    # Test 15: POST workspace invite
    success, _ = tester.test(
        "POST /api/workspaces/{id}/invite",
        "POST", f"/workspaces/{tester.workspace_id}/invite", 200,
        data={"email": "teammate@example.com"},
        workspace=False
    )
    
    if success:
        print("   ✓ Invited teammate@example.com")
    
    # Test 16: POST workspace reset-demo
    success, _ = tester.test(
        "POST /api/workspaces/{id}/reset-demo",
        "POST", f"/workspaces/{tester.workspace_id}/reset-demo", 200,
        workspace=False
    )
    
    if success:
        print("   ✓ Reset demo data")
        
        # Verify data was cleared
        success, emp_after_reset = tester.test(
            "GET /api/employees (after reset - should be empty)",
            "GET", "/employees", 200
        )
        
        if success:
            if len(emp_after_reset) == 0:
                print("   ✓ Employees cleared after reset")
            else:
                print(f"   ⚠ Still has {len(emp_after_reset)} employees after reset")
    
    # ========== BUSINESS PROFILE GROUNDING TESTS ==========
    print("\n" + "="*60)
    print("🧠 BUSINESS PROFILE GROUNDING")
    print("="*60)
    
    # First, set business profile with specific services
    success, _ = tester.test(
        "PATCH /api/workspaces/{id} (set business profile)",
        "PATCH", f"/workspaces/{tester.workspace_id}", 200,
        data={
            "business_profile": {
                "mission": "To deliver the finest coffee subscriptions worldwide",
                "services": ["Premium coffee subscriptions", "Coffee equipment rental", "Barista masterclasses"],
                "industry": "Coffee & Beverages"
            }
        },
        workspace=False
    )
    
    # Create an employee to chat with
    success, test_emp = tester.test(
        "POST /api/employees (for grounding test)",
        "POST", "/employees", 200,
        data={"name": "Bob", "role": "Customer Service", "tone": "helpful", "expertise": ["Customer Support"]}
    )
    
    test_emp_id = test_emp.get('id') if test_emp else None
    
    # Create a thread
    test_thread_id = None
    if test_emp_id:
        success, test_thread = tester.test(
            "POST /api/threads (for grounding test)",
            "POST", "/threads", 200,
            data={"employee_id": test_emp_id, "title": "Grounding Test"}
        )
        
        test_thread_id = test_thread.get('id') if test_thread else None
    
    # Test 17: Chat asking about business services (should reflect business_profile)
    if test_thread_id:
        print(f"\n🔍 Test {tester.tests_run + 1}: POST /api/chat (business profile grounding)")
        tester.tests_run += 1
        
        try:
            url = f"{BASE_URL}/chat"
            response = requests.post(
                url,
                json={
                    "thread_id": test_thread_id,
                    "message": "What services does this business offer?",
                    "web_search": False
                },
                headers=tester.headers(),
                stream=True,
                timeout=30
            )
            
            if response.status_code == 200:
                full_response = ""
                for line in response.iter_lines():
                    if line:
                        line_str = line.decode('utf-8')
                        if line_str.startswith('data: '):
                            try:
                                data = json.loads(line_str[6:])
                                if data.get('type') == 'delta':
                                    full_response += data.get('content', '')
                                elif data.get('type') == 'done':
                                    break
                            except json.JSONDecodeError:
                                pass
                
                # Check if response mentions the configured services
                if "coffee subscription" in full_response.lower() or "barista" in full_response.lower():
                    print("✅ PASS - Business profile grounding working")
                    print(f"   Response reflects configured services")
                    print(f"   Response preview: {full_response[:200]}...")
                    tester.tests_passed += 1
                    tester.results.append({"test": "Business profile grounding", "status": "PASS", "code": 200})
                else:
                    print(f"❌ FAIL - Response doesn't reflect business profile")
                    print(f"   Response: {full_response[:300]}")
                    tester.results.append({"test": "Business profile grounding", "status": "FAIL", "code": 200})
            else:
                print(f"❌ FAIL - Status: {response.status_code}")
                tester.results.append({"test": "Business profile grounding", "status": "FAIL", "code": response.status_code})
                
        except Exception as e:
            print(f"❌ FAIL - Exception: {str(e)}")
            tester.results.append({"test": "Business profile grounding", "status": "FAIL", "error": str(e)})
    
    # ========== PUBLIC FRONT DOOR TESTS ==========
    print("\n" + "="*60)
    print("🚪 PUBLIC FRONT DOOR (No Auth)")
    print("="*60)
    
    # First, enable public front door
    public_emp_id = test_emp_id
    if public_emp_id:
        success, _ = tester.test(
            "PATCH /api/workspaces/{id} (enable public)",
            "PATCH", f"/workspaces/{tester.workspace_id}", 200,
            data={
                "public_enabled": True,
                "public_employee_id": public_emp_id,
                "lead_capture_enabled": True,
                "greeting": "Welcome! How can we help you today?"
            },
            workspace=False
        )
        
        if success:
            print("   ✓ Public front door enabled")
    
    # Test 18: GET /api/public/{slug} (no auth)
    if tester.workspace_slug:
        success, public_meta = tester.test(
            "GET /api/public/{slug} (no auth)",
            "GET", f"/public/{tester.workspace_slug}", 200,
            auth=False, workspace=False
        )
        
        if success and public_meta:
            print(f"   Business name: {public_meta.get('name')}")
            print(f"   Greeting: {public_meta.get('greeting')}")
            print(f"   Lead capture: {public_meta.get('lead_capture_enabled')}")
            emp = public_meta.get('employee', {})
            if emp:
                print(f"   Employee: {emp.get('name')} - {emp.get('role')}")
    
    # Test 19: POST /api/public/{slug}/chat (SSE streaming, no auth)
    if tester.workspace_slug:
        visitor_id = str(uuid.uuid4())
        print(f"\n🔍 Test {tester.tests_run + 1}: POST /api/public/{tester.workspace_slug}/chat (no auth)")
        tester.tests_run += 1
        
        try:
            url = f"{BASE_URL}/public/{tester.workspace_slug}/chat"
            response = requests.post(
                url,
                json={
                    "visitor_id": visitor_id,
                    "message": "Hello! What services do you offer?"
                },
                headers={'Content-Type': 'application/json'},
                stream=True,
                timeout=30
            )
            
            if response.status_code == 200:
                full_response = ""
                done_received = False
                for line in response.iter_lines():
                    if line:
                        line_str = line.decode('utf-8')
                        if line_str.startswith('data: '):
                            try:
                                data = json.loads(line_str[6:])
                                if data.get('type') == 'delta':
                                    full_response += data.get('content', '')
                                elif data.get('type') == 'done':
                                    done_received = True
                                    break
                            except json.JSONDecodeError:
                                pass
                
                if done_received and len(full_response) > 0:
                    print("✅ PASS - Public chat streaming working")
                    print(f"   Response length: {len(full_response)} chars")
                    print(f"   Response preview: {full_response[:200]}...")
                    tester.tests_passed += 1
                    tester.results.append({"test": "Public chat SSE", "status": "PASS", "code": 200})
                else:
                    print(f"❌ FAIL - Stream incomplete")
                    tester.results.append({"test": "Public chat SSE", "status": "FAIL", "code": 200})
            else:
                print(f"❌ FAIL - Status: {response.status_code}")
                tester.results.append({"test": "Public chat SSE", "status": "FAIL", "code": response.status_code})
                
        except Exception as e:
            print(f"❌ FAIL - Exception: {str(e)}")
            tester.results.append({"test": "Public chat SSE", "status": "FAIL", "error": str(e)})
    
    # Test 20: POST /api/public/{slug}/lead (no auth)
    if tester.workspace_slug:
        success, lead = tester.test(
            "POST /api/public/{slug}/lead (no auth)",
            "POST", f"/public/{tester.workspace_slug}/lead", 200,
            data={
                "visitor_id": visitor_id,
                "name": "John Doe",
                "email": "john@example.com",
                "message": "I'm interested in your coffee subscriptions"
            },
            auth=False, workspace=False
        )
        
        if success and lead:
            print(f"   Lead captured: {lead.get('name')} ({lead.get('email')})")
    
    # Test 21: GET /api/leads (auth required - admin view)
    success, leads = tester.test(
        "GET /api/leads (auth required)",
        "GET", "/leads", 200
    )
    
    if success and leads:
        print(f"   Found {len(leads)} lead(s)")
        if len(leads) > 0:
            print(f"   Latest lead: {leads[0].get('name')} - {leads[0].get('email')}")
    
    # Test 22: GET /api/public/{slug} when public_enabled=false (should 404)
    # Disable public first
    success, _ = tester.test(
        "PATCH /api/workspaces/{id} (disable public)",
        "PATCH", f"/workspaces/{tester.workspace_id}", 200,
        data={"public_enabled": False},
        workspace=False
    )
    
    if success and tester.workspace_slug:
        success, _ = tester.test(
            "GET /api/public/{slug} (disabled - should 404)",
            "GET", f"/public/{tester.workspace_slug}", 404,
            auth=False, workspace=False
        )
        
        if success:
            print("   ✓ Correctly returned 404 when public disabled")
    
    # ========== SUMMARY ==========
    tester.print_summary()
    
    # Return exit code
    return 0 if tester.tests_passed == tester.tests_run else 1


if __name__ == "__main__":
    sys.exit(main())
