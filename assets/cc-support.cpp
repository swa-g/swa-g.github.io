// The same help for C++: new and delete go through the memory check, and an exception that nobody catches gets a clear message.
#include <cstdio>
#include <cstdlib>
#include <cxxabi.h>
#include <exception>
#include <new>
#include <string>
extern "C" { void* cc_malloc(size_t, int); void cc_free(void*, int); int __real___main_void(void);
int __wrap___main_void(void) {
    auto end = [](const char* kind, const char* what) { fflush(stdout); fprintf(stderr, "\x05%s|%s\n", kind, what); _Exit(1); };
    try { return __real___main_void(); }
    catch (const std::exception& e) { int s; char* n = abi::__cxa_demangle(typeid(e).name(), nullptr, nullptr, &s); end(n ? n : "std::exception", e.what()); }
    catch (const std::string& t) { end("std::string", t.c_str()); } catch (const char* t) { end("text", t); } catch (int i) { end("int", std::to_string(i).c_str()); } catch (...) { end("An exception", "of another type"); }
    return 1;
} }
static void* take(size_t n, int k) { void* p = cc_malloc(n ? n : 1, k); if (!p) throw std::bad_alloc(); return p; }
void* operator new(size_t n) { return take(n, -1); }
void* operator new[](size_t n) { return take(n, -2); }
void operator delete(void* p) noexcept { cc_free(p, -1); }
void operator delete[](void* p) noexcept { cc_free(p, -2); }
void operator delete(void* p, size_t) noexcept { cc_free(p, -1); }
void operator delete[](void* p, size_t) noexcept { cc_free(p, -2); }
