"""
Comprehensive API test for Digital Employee backend.
Tests all endpoints: employee, threads, messages, chat, memories, documents, tasks.
"""
import requests
import sys
import time
import json
from datetime import datetime
from pathlib import Path

# Public endpoint
BASE_URL = "https://ai-colleague-2.preview.emergentagent.com/api"

class APITester:
    def __init__(self):
        self.tests_run = 0
        self.tests_passed = 0
        self.results = []
        
    def test(self, name, method, endpoint, expected_status, data=None, files=None, stream=False):
        """Run a single API test"""
        url = f"{BASE_URL}{endpoint}"
        headers = {'Content-Type': 'application/json'} if not files else {}
        
        self.tests_run += 1
        print(f"\n🔍 Test {self.tests_run}: {name}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                if files:
                    response = requests.post(url, files=files, timeout=10)
                elif stream:
                    response = requests.post(url, json=data, headers=headers, stream=True, timeout=30)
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
                result = {"test": name, "status": "PASS", "code": response.status_code}
                
                # Return response data for chaining tests
                if not stream:
                    try:
                        return True, response.json()
                    except Exception:
                        return True, {}
                else:
                    return True, response
            else:
                print(f"❌ FAIL - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    print(f"   Error: {error_detail}")
                except Exception:
                    print(f"   Response: {response.text[:200]}")
                result = {"test": name, "status": "FAIL", "code": response.status_code}
                return False, {}
                
        except Exception as e:
            print(f"❌ FAIL - Exception: {str(e)}")
            result = {"test": name, "status": "FAIL", "error": str(e)}
            return False, {}
        finally:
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
    print("🚀 Digital Employee Backend API Tests")
    print("="*60)
    
    # ========== EMPLOYEE TESTS ==========
    print("\n" + "="*60)
    print("👤 EMPLOYEE ENDPOINTS")
    print("="*60)
    
    # Test 1: Get employee (should exist - Ava)
    success, employee = tester.test(
        "GET /api/employee",
        "GET", "/employee", 200
    )
    
    if success and employee:
        print(f"   Employee: {employee.get('name', 'N/A')} - {employee.get('role', 'N/A')}")
    
    # Test 2: Update employee
    success, updated_emp = tester.test(
        "POST /api/employee (update)",
        "POST", "/employee", 200,
        data={
            "name": "Ava",
            "role": "Executive Assistant",
            "tone": "friendly and professional",
            "expertise": ["Operations", "Research"],
            "company": "Bean Box",
            "instructions": "Test instructions"
        }
    )
    
    # ========== THREADS TESTS ==========
    print("\n" + "="*60)
    print("💬 THREADS ENDPOINTS")
    print("="*60)
    
    # Test 3: List threads
    success, threads = tester.test(
        "GET /api/threads",
        "GET", "/threads", 200
    )
    
    if success and threads:
        print(f"   Found {len(threads)} thread(s)")
    
    # Test 4: Create new thread
    success, new_thread = tester.test(
        "POST /api/threads",
        "POST", "/threads", 200,
        data={"title": "Test Thread"}
    )
    
    thread_id = None
    if success and new_thread:
        thread_id = new_thread.get('id')
        print(f"   Created thread: {thread_id}")
    
    if thread_id:
        # Test 5: Rename thread
        success, renamed = tester.test(
            "PATCH /api/threads/{id}",
            "PATCH", f"/threads/{thread_id}", 200,
            data={"title": "Renamed Test Thread"}
        )
        
        # Test 6: Get messages (should be empty)
        success, messages = tester.test(
            "GET /api/threads/{id}/messages",
            "GET", f"/threads/{thread_id}/messages", 200
        )
        
        if success:
            print(f"   Messages in thread: {len(messages)}")
    
    # ========== CHAT/SSE TESTS ==========
    print("\n" + "="*60)
    print("💭 CHAT STREAMING ENDPOINT")
    print("="*60)
    
    if thread_id:
        # Test 7: Send chat message (SSE streaming)
        print(f"\n🔍 Test {tester.tests_run + 1}: POST /api/chat (SSE streaming)")
        tester.tests_run += 1
        
        try:
            url = f"{BASE_URL}/chat"
            response = requests.post(
                url,
                json={
                    "thread_id": thread_id,
                    "message": "Hello! What's your name?",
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
                
                for line in response.iter_lines():
                    if line:
                        line_str = line.decode('utf-8')
                        if line_str.startswith('data: '):
                            try:
                                data = json.loads(line_str[6:])
                                if data.get('type') == 'delta':
                                    delta_count += 1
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
                else:
                    print(f"❌ FAIL - Stream incomplete (deltas: {delta_count}, done: {done_received})")
                    tester.results.append({"test": "POST /api/chat (SSE)", "status": "FAIL", "code": 200})
            else:
                print(f"❌ FAIL - Status: {response.status_code}")
                tester.results.append({"test": "POST /api/chat (SSE)", "status": "FAIL", "code": response.status_code})
                
        except Exception as e:
            print(f"❌ FAIL - Exception: {str(e)}")
            tester.results.append({"test": "POST /api/chat (SSE)", "status": "FAIL", "error": str(e)})
        
        # Wait a moment for message to persist
        time.sleep(1)
        
        # Test 8: Verify messages were persisted
        success, messages = tester.test(
            "GET /api/threads/{id}/messages (after chat)",
            "GET", f"/threads/{thread_id}/messages", 200
        )
        
        if success and messages:
            print(f"   Messages after chat: {len(messages)}")
            if len(messages) >= 2:
                print(f"   ✓ User and assistant messages persisted")
    
    # ========== MEMORIES TESTS ==========
    print("\n" + "="*60)
    print("🧠 MEMORIES ENDPOINTS")
    print("="*60)
    
    # Test 9: List memories
    success, memories = tester.test(
        "GET /api/memories",
        "GET", "/memories", 200
    )
    
    if success:
        print(f"   Found {len(memories)} memory/memories")
    
    # Test 10: Create memory
    success, new_memory = tester.test(
        "POST /api/memories",
        "POST", "/memories", 200,
        data={"content": "Test memory fact", "category": "Testing"}
    )
    
    memory_id = None
    if success and new_memory:
        memory_id = new_memory.get('id')
        print(f"   Created memory: {memory_id}")
    
    if memory_id:
        # Test 11: Update memory
        success, updated_mem = tester.test(
            "PATCH /api/memories/{id}",
            "PATCH", f"/memories/{memory_id}", 200,
            data={"content": "Updated test memory fact"}
        )
        
        # Test 12: Delete memory
        success, _ = tester.test(
            "DELETE /api/memories/{id}",
            "DELETE", f"/memories/{memory_id}", 200
        )
    
    # Test 13: Extract memory from thread
    if thread_id:
        success, extracted = tester.test(
            "POST /api/threads/{id}/extract-memory",
            "POST", f"/threads/{thread_id}/extract-memory", 200
        )
        
        if success and extracted:
            print(f"   Extracted: {extracted.get('message', 'N/A')}")
    
    # ========== DOCUMENTS TESTS ==========
    print("\n" + "="*60)
    print("📄 DOCUMENTS ENDPOINTS")
    print("="*60)
    
    if thread_id:
        # Test 14: Upload document (TXT)
        test_content = "This is a test document.\nProject Alpha budget: $100,000.\nDeadline: December 1st."
        test_file = Path("/tmp/test_doc.txt")
        test_file.write_text(test_content)
        
        success, uploaded_doc = tester.test(
            "POST /api/threads/{id}/documents",
            "POST", f"/threads/{thread_id}/documents", 200,
            files={'file': ('test_doc.txt', open(test_file, 'rb'), 'text/plain')}
        )
        
        doc_id = None
        if success and uploaded_doc:
            doc_id = uploaded_doc.get('id')
            print(f"   Uploaded doc: {doc_id}")
            print(f"   Size: {uploaded_doc.get('size')} bytes, Chars: {uploaded_doc.get('char_count')}")
        
        # Test 15: List documents
        success, docs = tester.test(
            "GET /api/threads/{id}/documents",
            "GET", f"/threads/{thread_id}/documents", 200
        )
        
        if success:
            print(f"   Documents in thread: {len(docs)}")
        
        # Test 16: Chat with document context
        if doc_id:
            print(f"\n🔍 Test {tester.tests_run + 1}: POST /api/chat (with document)")
            tester.tests_run += 1
            
            try:
                url = f"{BASE_URL}/chat"
                response = requests.post(
                    url,
                    json={
                        "thread_id": thread_id,
                        "message": "What is Project Alpha's budget?",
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
                    
                    # Check if response mentions the budget
                    if "100" in full_response or "100,000" in full_response:
                        print("✅ PASS - Document QA working")
                        print(f"   Response contains budget info: {full_response[:100]}...")
                        tester.tests_passed += 1
                        tester.results.append({"test": "Document QA", "status": "PASS", "code": 200})
                    else:
                        print(f"❌ FAIL - Response doesn't contain expected info")
                        print(f"   Response: {full_response[:200]}")
                        tester.results.append({"test": "Document QA", "status": "FAIL", "code": 200})
                else:
                    print(f"❌ FAIL - Status: {response.status_code}")
                    tester.results.append({"test": "Document QA", "status": "FAIL", "code": response.status_code})
                    
            except Exception as e:
                print(f"❌ FAIL - Exception: {str(e)}")
                tester.results.append({"test": "Document QA", "status": "FAIL", "error": str(e)})
        
        # Test 17: Delete document
        if doc_id:
            success, _ = tester.test(
                "DELETE /api/documents/{id}",
                "DELETE", f"/documents/{doc_id}", 200
            )
    
    # ========== TASKS TESTS ==========
    print("\n" + "="*60)
    print("✅ TASKS ENDPOINTS")
    print("="*60)
    
    # Test 18: List all tasks
    success, tasks = tester.test(
        "GET /api/tasks",
        "GET", "/tasks", 200
    )
    
    if success:
        print(f"   Found {len(tasks)} task(s)")
    
    # Test 19: Create task
    success, new_task = tester.test(
        "POST /api/tasks",
        "POST", "/tasks", 200,
        data={
            "title": "Test Task",
            "description": "This is a test task",
            "status": "todo",
            "thread_id": thread_id
        }
    )
    
    task_id = None
    if success and new_task:
        task_id = new_task.get('id')
        print(f"   Created task: {task_id}")
    
    if task_id:
        # Test 20: Update task status
        success, updated_task = tester.test(
            "PATCH /api/tasks/{id}",
            "PATCH", f"/tasks/{task_id}", 200,
            data={"status": "in_progress"}
        )
        
        if success and updated_task:
            print(f"   Task status: {updated_task.get('status')}")
        
        # Test 21: List tasks for specific thread
        if thread_id:
            success, thread_tasks = tester.test(
                "GET /api/tasks?thread_id={id}",
                "GET", f"/tasks?thread_id={thread_id}", 200
            )
            
            if success:
                print(f"   Tasks in thread: {len(thread_tasks)}")
        
        # Test 22: Delete task
        success, _ = tester.test(
            "DELETE /api/tasks/{id}",
            "DELETE", f"/tasks/{task_id}", 200
        )
    
    # ========== CLEANUP ==========
    print("\n" + "="*60)
    print("🧹 CLEANUP")
    print("="*60)
    
    # Delete test thread
    if thread_id:
        success, _ = tester.test(
            "DELETE /api/threads/{id} (cleanup)",
            "DELETE", f"/threads/{thread_id}", 200
        )
    
    # ========== SUMMARY ==========
    tester.print_summary()
    
    # Return exit code
    return 0 if tester.tests_passed == tester.tests_run else 1


if __name__ == "__main__":
    sys.exit(main())
