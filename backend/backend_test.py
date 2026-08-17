"""
Comprehensive API test for Digital Employee backend - Multi-employee iteration.
Tests: employees CRUD, threads/tasks scoped by employee, library docs, briefings, chat streaming.
"""
import requests
import sys
import time
import json
from pathlib import Path

# Public endpoint
BASE_URL = "https://ai-colleague-2.preview.emergentagent.com/api"

class APITester:
    def __init__(self):
        self.tests_run = 0
        self.tests_passed = 0
        self.results = []
        self.employee_ids = []
        self.thread_ids = []
        
    def test(self, name, method, endpoint, expected_status, data=None, files=None, params=None):
        """Run a single API test"""
        url = f"{BASE_URL}{endpoint}"
        headers = {'Content-Type': 'application/json'} if not files else {}
        
        self.tests_run += 1
        print(f"\n🔍 Test {self.tests_run}: {name}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params, timeout=10)
            elif method == 'POST':
                if files:
                    response = requests.post(url, files=files, timeout=10)
                else:
                    response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PATCH':
                response = requests.patch(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)
            
            success = response.status_code == expected_status
            
            if success:
                self.tests_passed += 1
                print(f"✅ PASS - Status: {response.status_code}")
                
                # Return response data for chaining tests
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
    print("🚀 Digital Employee Backend API Tests - Multi-Employee")
    print("="*60)
    
    # ========== EMPLOYEES TESTS ==========
    print("\n" + "="*60)
    print("👥 EMPLOYEES ENDPOINTS (Multi-employee model)")
    print("="*60)
    
    # Test 1: List employees (should have at least Ava from migration)
    success, employees = tester.test(
        "GET /api/employees",
        "GET", "/employees", 200
    )
    
    if success and employees:
        print(f"   Found {len(employees)} employee(s)")
        for emp in employees:
            print(f"   - {emp.get('name', 'N/A')} ({emp.get('role', 'N/A')})")
            tester.employee_ids.append(emp.get('id'))
    
    # Verify migration: check if 'Ava' exists
    ava_exists = any(e.get('name') == 'Ava' for e in employees) if employees else False
    if ava_exists:
        print("   ✓ Migration successful: 'Ava' employee found")
    else:
        print("   ⚠ Warning: 'Ava' employee not found (migration may not have run)")
    
    # Test 2: Create new employee
    success, new_emp = tester.test(
        "POST /api/employees",
        "POST", "/employees", 200,
        data={
            "name": "Max",
            "role": "Research Analyst",
            "tone": "analytical and concise",
            "expertise": ["Research", "Data Analysis"],
            "company": "Test Corp",
            "instructions": "Focus on data-driven insights",
            "briefing_enabled": True,
            "briefing_time": "09:00",
            "briefing_instructions": "Summarize key research findings"
        }
    )
    
    new_emp_id = None
    if success and new_emp:
        new_emp_id = new_emp.get('id')
        tester.employee_ids.append(new_emp_id)
        print(f"   Created employee: {new_emp_id}")
        print(f"   Name: {new_emp.get('name')}, Role: {new_emp.get('role')}")
    
    # Test 3: Get specific employee
    if new_emp_id:
        success, emp_detail = tester.test(
            "GET /api/employees/{id}",
            "GET", f"/employees/{new_emp_id}", 200
        )
        
        if success and emp_detail:
            print(f"   Retrieved: {emp_detail.get('name')} - {emp_detail.get('role')}")
    
    # Test 4: Update employee (including briefing settings)
    if new_emp_id:
        success, updated_emp = tester.test(
            "PATCH /api/employees/{id}",
            "PATCH", f"/employees/{new_emp_id}", 200,
            data={
                "role": "Senior Research Analyst",
                "briefing_enabled": False,
                "briefing_time": "10:00"
            }
        )
        
        if success and updated_emp:
            print(f"   Updated role: {updated_emp.get('role')}")
            print(f"   Briefing enabled: {updated_emp.get('briefing_enabled')}")
    
    # Test 5: Try to delete last employee (should fail with 400)
    if len(tester.employee_ids) == 1:
        success, _ = tester.test(
            "DELETE /api/employees/{id} (last employee - should fail)",
            "DELETE", f"/employees/{tester.employee_ids[0]}", 400
        )
        if success:
            print("   ✓ Correctly prevented deletion of last employee")
    
    # ========== THREADS SCOPED BY EMPLOYEE ==========
    print("\n" + "="*60)
    print("💬 THREADS ENDPOINTS (Scoped by employee)")
    print("="*60)
    
    # Test 6: Create thread for first employee
    if len(tester.employee_ids) > 0:
        emp1_id = tester.employee_ids[0]
        success, thread1 = tester.test(
            "POST /api/threads (employee 1)",
            "POST", "/threads", 200,
            data={"employee_id": emp1_id, "title": "Employee 1 Thread"}
        )
        
        if success and thread1:
            thread1_id = thread1.get('id')
            tester.thread_ids.append(thread1_id)
            print(f"   Created thread for employee 1: {thread1_id}")
    
    # Test 7: Create thread for second employee (if exists)
    if len(tester.employee_ids) > 1:
        emp2_id = tester.employee_ids[1]
        success, thread2 = tester.test(
            "POST /api/threads (employee 2)",
            "POST", "/threads", 200,
            data={"employee_id": emp2_id, "title": "Employee 2 Thread"}
        )
        
        if success and thread2:
            thread2_id = thread2.get('id')
            tester.thread_ids.append(thread2_id)
            print(f"   Created thread for employee 2: {thread2_id}")
    
    # Test 8: List threads filtered by employee_id
    if len(tester.employee_ids) > 0:
        emp1_id = tester.employee_ids[0]
        success, emp1_threads = tester.test(
            "GET /api/threads?employee_id={id}",
            "GET", "/threads", 200,
            params={"employee_id": emp1_id}
        )
        
        if success and emp1_threads:
            print(f"   Employee 1 has {len(emp1_threads)} thread(s)")
            # Verify all threads belong to this employee
            all_match = all(t.get('employee_id') == emp1_id for t in emp1_threads)
            if all_match:
                print("   ✓ All threads correctly scoped to employee 1")
            else:
                print("   ❌ Some threads don't belong to employee 1")
    
    # ========== TASKS SCOPED BY EMPLOYEE ==========
    print("\n" + "="*60)
    print("✅ TASKS ENDPOINTS (Scoped by employee)")
    print("="*60)
    
    # Test 9: Create task for employee 1
    task1_id = None
    if len(tester.employee_ids) > 0 and len(tester.thread_ids) > 0:
        emp1_id = tester.employee_ids[0]
        thread1_id = tester.thread_ids[0]
        success, task1 = tester.test(
            "POST /api/tasks (employee 1)",
            "POST", "/tasks", 200,
            data={
                "title": "Task for Employee 1",
                "description": "Test task",
                "status": "todo",
                "employee_id": emp1_id,
                "thread_id": thread1_id
            }
        )
        
        if success and task1:
            task1_id = task1.get('id')
            print(f"   Created task for employee 1: {task1_id}")
    
    # Test 10: Create task for employee 2
    task2_id = None
    if len(tester.employee_ids) > 1 and len(tester.thread_ids) > 1:
        emp2_id = tester.employee_ids[1]
        thread2_id = tester.thread_ids[1]
        success, task2 = tester.test(
            "POST /api/tasks (employee 2)",
            "POST", "/tasks", 200,
            data={
                "title": "Task for Employee 2",
                "description": "Another test task",
                "status": "in_progress",
                "employee_id": emp2_id,
                "thread_id": thread2_id
            }
        )
        
        if success and task2:
            task2_id = task2.get('id')
            print(f"   Created task for employee 2: {task2_id}")
    
    # Test 11: List tasks filtered by employee_id
    if len(tester.employee_ids) > 0:
        emp1_id = tester.employee_ids[0]
        success, emp1_tasks = tester.test(
            "GET /api/tasks?employee_id={id}",
            "GET", "/tasks", 200,
            params={"employee_id": emp1_id}
        )
        
        if success and emp1_tasks:
            print(f"   Employee 1 has {len(emp1_tasks)} task(s)")
            # Verify all tasks belong to this employee
            all_match = all(t.get('employee_id') == emp1_id for t in emp1_tasks)
            if all_match:
                print("   ✓ All tasks correctly scoped to employee 1")
            else:
                print("   ❌ Some tasks don't belong to employee 1")
    
    # ========== DOCUMENT LIBRARY TESTS ==========
    print("\n" + "="*60)
    print("📚 DOCUMENT LIBRARY (Shared across team)")
    print("="*60)
    
    # Test 12: Upload library document with unique fact
    library_doc_id = None
    test_content = "COMPANY KNOWLEDGE BASE\n\nThe office WiFi password is Falcon-2026.\nOur main product is the Digital Employee AI platform.\nHeadquarters: San Francisco, CA."
    test_file = Path("/tmp/library_doc.txt")
    test_file.write_text(test_content)
    
    success, library_doc = tester.test(
        "POST /api/library/documents",
        "POST", "/library/documents", 200,
        files={'file': ('company_knowledge.txt', open(test_file, 'rb'), 'text/plain')}
    )
    
    if success and library_doc:
        library_doc_id = library_doc.get('id')
        print(f"   Uploaded library doc: {library_doc_id}")
        print(f"   Name: {library_doc.get('name')}")
        print(f"   Size: {library_doc.get('size')} bytes, Chars: {library_doc.get('char_count')}")
    
    # Test 13: List library documents
    success, library_docs = tester.test(
        "GET /api/library/documents",
        "GET", "/library/documents", 200
    )
    
    if success and library_docs:
        print(f"   Library has {len(library_docs)} document(s)")
        for doc in library_docs:
            print(f"   - {doc.get('name')} ({doc.get('kind')}, {doc.get('char_count')} chars)")
    
    # Test 14: Upload thread-scoped document
    thread_doc_id = None
    if len(tester.thread_ids) > 0:
        thread_id = tester.thread_ids[0]
        thread_content = "PROJECT ALPHA\n\nBudget: $50,000\nDeadline: Q4 2025\nLead: Sarah Chen"
        thread_file = Path("/tmp/thread_doc.txt")
        thread_file.write_text(thread_content)
        
        success, thread_doc = tester.test(
            "POST /api/threads/{id}/documents",
            "POST", f"/threads/{thread_id}/documents", 200,
            files={'file': ('project_alpha.txt', open(thread_file, 'rb'), 'text/plain')}
        )
        
        if success and thread_doc:
            thread_doc_id = thread_doc.get('id')
            print(f"   Uploaded thread doc: {thread_doc_id}")
    
    # Test 15: List thread documents (should only return scope=thread, not library)
    if len(tester.thread_ids) > 0:
        thread_id = tester.thread_ids[0]
        success, thread_docs = tester.test(
            "GET /api/threads/{id}/documents",
            "GET", f"/threads/{thread_id}/documents", 200
        )
        
        if success and thread_docs:
            print(f"   Thread has {len(thread_docs)} document(s)")
            # Verify no library docs are returned
            has_library = any(d.get('scope') == 'library' for d in thread_docs)
            if not has_library:
                print("   ✓ Thread docs list correctly excludes library docs")
            else:
                print("   ❌ Thread docs list incorrectly includes library docs")
    
    # Test 16: Verify library doc is injected into chat context
    # Create a NEW thread (no thread-scoped docs) and ask about the WiFi password
    if len(tester.employee_ids) > 0:
        emp_id = tester.employee_ids[0]
        success, new_thread = tester.test(
            "POST /api/threads (for library doc test)",
            "POST", "/threads", 200,
            data={"employee_id": emp_id, "title": "Library Doc Test"}
        )
        
        if success and new_thread:
            test_thread_id = new_thread.get('id')
            print(f"   Created test thread: {test_thread_id}")
            
            # Test 17: Chat asking about library doc content
            print(f"\n🔍 Test {tester.tests_run + 1}: POST /api/chat (library doc grounding)")
            tester.tests_run += 1
            
            try:
                url = f"{BASE_URL}/chat"
                response = requests.post(
                    url,
                    json={
                        "thread_id": test_thread_id,
                        "message": "What is the office WiFi password?",
                        "web_search": False
                    },
                    headers={'Content-Type': 'application/json'},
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
                    
                    # Check if response contains the WiFi password from library doc
                    if "Falcon-2026" in full_response or "falcon-2026" in full_response.lower():
                        print("✅ PASS - Library doc grounding working")
                        print(f"   Response contains WiFi password from library doc")
                        print(f"   Response preview: {full_response[:150]}...")
                        tester.tests_passed += 1
                        tester.results.append({"test": "Library doc grounding", "status": "PASS", "code": 200})
                    else:
                        print(f"❌ FAIL - Response doesn't contain library doc info")
                        print(f"   Response: {full_response[:300]}")
                        tester.results.append({"test": "Library doc grounding", "status": "FAIL", "code": 200})
                else:
                    print(f"❌ FAIL - Status: {response.status_code}")
                    tester.results.append({"test": "Library doc grounding", "status": "FAIL", "code": response.status_code})
                    
            except Exception as e:
                print(f"❌ FAIL - Exception: {str(e)}")
                tester.results.append({"test": "Library doc grounding", "status": "FAIL", "error": str(e)})
            
            # Cleanup test thread
            requests.delete(f"{BASE_URL}/threads/{test_thread_id}")
    
    # ========== BRIEFINGS TESTS ==========
    print("\n" + "="*60)
    print("☀️ BRIEFINGS ENDPOINTS")
    print("="*60)
    
    # Test 18: Run briefing for employee
    briefing_id = None
    if len(tester.employee_ids) > 0:
        emp_id = tester.employee_ids[0]
        
        print(f"\n🔍 Test {tester.tests_run + 1}: POST /api/employees/{emp_id}/briefings/run")
        tester.tests_run += 1
        
        try:
            url = f"{BASE_URL}/employees/{emp_id}/briefings/run"
            response = requests.post(url, headers={'Content-Type': 'application/json'}, timeout=30)
            
            if response.status_code == 200:
                briefing = response.json()
                briefing_id = briefing.get('id')
                content = briefing.get('content', '')
                print("✅ PASS - Briefing generated")
                print(f"   Briefing ID: {briefing_id}")
                print(f"   Content length: {len(content)} chars")
                print(f"   Preview: {content[:150]}...")
                tester.tests_passed += 1
                tester.results.append({"test": "Run briefing", "status": "PASS", "code": 200})
            else:
                print(f"❌ FAIL - Status: {response.status_code}")
                tester.results.append({"test": "Run briefing", "status": "FAIL", "code": response.status_code})
        except Exception as e:
            print(f"❌ FAIL - Exception: {str(e)}")
            tester.results.append({"test": "Run briefing", "status": "FAIL", "error": str(e)})
    
    # Test 19: List briefings for employee
    if len(tester.employee_ids) > 0:
        emp_id = tester.employee_ids[0]
        success, briefings = tester.test(
            "GET /api/employees/{id}/briefings",
            "GET", f"/employees/{emp_id}/briefings", 200
        )
        
        if success and briefings:
            print(f"   Employee has {len(briefings)} briefing(s)")
    
    # Test 20: Mark briefing as read
    if briefing_id:
        success, _ = tester.test(
            "PATCH /api/briefings/{id}/read",
            "PATCH", f"/briefings/{briefing_id}/read", 200
        )
    
    # Test 21: Delete briefing
    if briefing_id:
        success, _ = tester.test(
            "DELETE /api/briefings/{id}",
            "DELETE", f"/briefings/{briefing_id}", 200
        )
    
    # ========== CHAT STREAMING WITH EMPLOYEE PERSONA ==========
    print("\n" + "="*60)
    print("💭 CHAT STREAMING (Verify employee persona)")
    print("="*60)
    
    if len(tester.thread_ids) > 0:
        thread_id = tester.thread_ids[0]
        
        print(f"\n🔍 Test {tester.tests_run + 1}: POST /api/chat (SSE streaming)")
        tester.tests_run += 1
        
        try:
            url = f"{BASE_URL}/chat"
            response = requests.post(
                url,
                json={
                    "thread_id": thread_id,
                    "message": "Hello! What's your name and role?",
                    "web_search": False
                },
                headers={'Content-Type': 'application/json'},
                stream=True,
                timeout=30
            )
            
            if response.status_code == 200:
                print("✅ PASS - Status: 200")
                print("   Streaming response:")
                
                delta_count = 0
                done_received = False
                full_response = ""
                
                for line in response.iter_lines():
                    if line:
                        line_str = line.decode('utf-8')
                        if line_str.startswith('data: '):
                            try:
                                data = json.loads(line_str[6:])
                                if data.get('type') == 'delta':
                                    delta_count += 1
                                    full_response += data.get('content', '')
                                    if delta_count <= 3:
                                        print(f"   Delta: {data.get('content', '')[:50]}")
                                elif data.get('type') == 'tool':
                                    print(f"   Tool used: {data.get('name')}")
                                elif data.get('type') == 'done':
                                    done_received = True
                                    print(f"   Stream complete. Message ID: {data.get('message_id')}")
                                    break
                            except json.JSONDecodeError:
                                pass
                
                if done_received and delta_count > 0:
                    tester.tests_passed += 1
                    tester.results.append({"test": "POST /api/chat (SSE)", "status": "PASS", "code": 200})
                    print(f"   Total deltas received: {delta_count}")
                    print(f"   Response preview: {full_response[:200]}...")
                else:
                    print(f"❌ FAIL - Stream incomplete (deltas: {delta_count}, done: {done_received})")
                    tester.results.append({"test": "POST /api/chat (SSE)", "status": "FAIL", "code": 200})
            else:
                print(f"❌ FAIL - Status: {response.status_code}")
                tester.results.append({"test": "POST /api/chat (SSE)", "status": "FAIL", "code": response.status_code})
                
        except Exception as e:
            print(f"❌ FAIL - Exception: {str(e)}")
            tester.results.append({"test": "POST /api/chat (SSE)", "status": "FAIL", "error": str(e)})
    
    # ========== CLEANUP ==========
    print("\n" + "="*60)
    print("🧹 CLEANUP")
    print("="*60)
    
    # Delete test tasks
    if task1_id:
        requests.delete(f"{BASE_URL}/tasks/{task1_id}")
    if task2_id:
        requests.delete(f"{BASE_URL}/tasks/{task2_id}")
    
    # Delete test threads
    for thread_id in tester.thread_ids:
        requests.delete(f"{BASE_URL}/threads/{thread_id}")
    
    # Delete library doc
    if library_doc_id:
        requests.delete(f"{BASE_URL}/documents/{library_doc_id}")
    
    # Delete test employee (if we created one and there are multiple)
    if new_emp_id and len(tester.employee_ids) > 1:
        success, _ = tester.test(
            "DELETE /api/employees/{id} (cleanup)",
            "DELETE", f"/employees/{new_emp_id}", 200
        )
    
    # ========== SUMMARY ==========
    tester.print_summary()
    
    # Return exit code
    return 0 if tester.tests_passed == tester.tests_run else 1


if __name__ == "__main__":
    sys.exit(main())
