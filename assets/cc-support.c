/* Helps beginners in the C and C++ courses: unbuffered output, clear messages for undefined behaviour, and a memory check.
   Compiled once in the browser (cc-worker.js) and linked to every program. */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <time.h>

#ifdef __wasm__
clock_t clock(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return (clock_t)(t.tv_sec * 1.0 * CLOCKS_PER_SEC + t.tv_nsec / (1000000000.0 / CLOCKS_PER_SEC)); }
#endif

__attribute__((constructor(101))) static void unbuffered(void) { setvbuf(stdout, NULL, _IONBF, 0); }

/* ---- undefined behaviour: clang calls these functions when a check fails ---- */
struct loc { const char *file; uint32_t line, col; };
struct type { uint16_t kind, info; char name[]; };
static void say(struct loc *l, const char *text) { fflush(stdout); fprintf(stderr, "\x02%u|%s\n", (unsigned)l->line, text); _Exit(99); }
static long long num(struct type *t, uintptr_t v) {
    unsigned bits = 1u << (t->info >> 1); int sgn = t->info & 1;
    if (bits > 32) return *(long long *)v;
    if (bits == 32) return sgn ? (long long)(int32_t)v : (long long)(uint32_t)v;
    return sgn ? (long long)((int32_t)(v << (32 - bits)) >> (32 - bits)) : (long long)v;
}
struct tdata { struct loc l; struct type *t; };
static char B[200];
#define OVER(NAME, SIGN) void __ubsan_handle_##NAME##_overflow(struct tdata *d, uintptr_t a, uintptr_t b) { snprintf(B, sizeof B, "%lld " SIGN " %lld doesn't fit into the type %s", num(d->t, a), num(d->t, b), d->t->name); say(&d->l, B); }
OVER(add, "+") OVER(sub, "-") OVER(mul, "*")
void __ubsan_handle_negate_overflow(struct tdata *d, uintptr_t a) { snprintf(B, sizeof B, "-(%lld) doesn't fit into the type %s", num(d->t, a), d->t->name); say(&d->l, B); }
void __ubsan_handle_divrem_overflow(struct tdata *d, uintptr_t a, uintptr_t b) { if (num(d->t, b) == 0) say(&d->l, "division by zero"); snprintf(B, sizeof B, "%lld / %lld doesn't fit", num(d->t, a), num(d->t, b)); say(&d->l, B); }
struct shift { struct loc l; struct type *a, *b; };
void __ubsan_handle_shift_out_of_bounds(struct shift *d, uintptr_t a, uintptr_t b) { snprintf(B, sizeof B, "a shift by %lld isn't allowed for %s", num(d->b, b), d->a->name); say(&d->l, B); }
struct bounds { struct loc l; struct type *array, *index; };
void __ubsan_handle_out_of_bounds(struct bounds *d, uintptr_t i) { snprintf(B, sizeof B, "index %lld is outside the array of type %s", num(d->index, i), d->array->name); say(&d->l, B); }
struct mismatch { struct loc l; struct type *t; unsigned char align, kind; };
void __ubsan_handle_type_mismatch_v1(struct mismatch *d, uintptr_t p) { if (!p) say(&d->l, "a null pointer was used"); snprintf(B, sizeof B, "the address %#lx isn't a valid place for %s", (unsigned long)p, d->t->name); say(&d->l, B); }
void __ubsan_handle_pointer_overflow(struct loc *l, uintptr_t a, uintptr_t b) { (void)b; say(l, a ? "pointer arithmetic went outside the memory" : "arithmetic with a null pointer"); }
void __ubsan_handle_vla_bound_not_positive(struct tdata *d, uintptr_t v) { snprintf(B, sizeof B, "an array can't have the length %lld", num(d->t, v)); say(&d->l, B); }
void __ubsan_handle_load_invalid_value(struct tdata *d, uintptr_t v) { snprintf(B, sizeof B, "%lld isn't a valid value for %s (never set?)", num(d->t, v), d->t->name); say(&d->l, B); }
void __ubsan_handle_builtin_unreachable(struct loc *l) { say(l, "the program reached a place that should be impossible"); }
void __ubsan_handle_missing_return(struct loc *l) { say(l, "the function ended without returning a value"); }

/* ---- memory check: cc-track.h sends malloc and free here, with the line number; cc-support.cpp does it for new and delete ---- */
struct block { uint32_t size; int line; struct block *next; uint32_t state; };     /* state: 1 in use, 2 freed; line -1: new, -2: new[] */
#define GUARD 16
static struct block *blocks; static char W[60];
static const char *from(int line) { if (line > 0) snprintf(W, sizeof W, "from line %d", line); else strcpy(W, line == -2 ? "from new[]" : "from new"); return W; }
static void mem(int line, const char *text) { fflush(stdout); fprintf(stderr, "\x02%d|%s\n", line > 0 ? line : 0, text); _Exit(99); }
static int damaged(struct block *b) { unsigned char *e = (unsigned char *)(b + 1) + b->size; for (int i = 0; i < GUARD; i++) if (e[i] != 0xA5) return 1; return 0; }
static struct block *find(void *p) { for (struct block *b = blocks; b; b = b->next) if ((void *)(b + 1) == p) return b; return NULL; }
static void report(void) {
    unsigned n = 0, bytes = 0; int line = 0; if (!blocks) return;
    for (struct block *b = blocks; b; b = b->next) {
        if (damaged(b)) { fprintf(stderr, "\x03" "bad|The program wrote past the end of the %u bytes %s.\n", b->size, from(b->line)); return; }
        if (b->state == 2) { unsigned char *q = (unsigned char *)(b + 1); for (unsigned i = 0; i < b->size; i++) if (q[i] != 0xDD) { fprintf(stderr, "\x03" "bad|The program changed memory %s after it had been freed.\n", from(b->line)); return; } }
        if (b->state == 1) { n++; bytes += b->size; line = b->line; }
    }
    if (n == 1) fprintf(stderr, "\x03" "leak|%u byte%s %s %s never freed.\n", bytes, bytes == 1 ? "" : "s", from(line), bytes == 1 ? "was" : "were");
    else if (n) fprintf(stderr, "\x03" "leak|%u blocks with %u bytes in all were never freed (the first one is %s).\n", n, bytes, from(line));
    else fprintf(stderr, "\x03" "ok|All memory from %s was freed.\n", line < 0 || blocks->line < 0 ? "new" : "malloc");
}
__attribute__((constructor(102))) static void watch(void) { atexit(report); }
void *cc_malloc(size_t n, int line) {
    if (n > 200000000) return NULL;
    struct block *b = malloc(sizeof *b + n + GUARD); if (!b) return NULL;
    b->size = n; b->line = line; b->state = 1; b->next = blocks; blocks = b; memset(b + 1, 0xCD, n); memset((char *)(b + 1) + n, 0xA5, GUARD); return b + 1;
}
void *cc_calloc(size_t n, size_t s, int line) { void *p = cc_malloc(n * s, line); if (p) memset(p, 0, n * s); return p; }
void cc_free(void *p, int line) {
    if (!p) return; struct block *b = find(p); int cpp = line < 0;
    if (!b) mem(line, cpp ? "delete got an address that doesn't come from new" : "free got an address that doesn't come from malloc");
    if (b->state == 2) mem(line, cpp ? "this memory was deleted already" : "this memory was freed already");
    if (cpp && b->line < 0 && b->line != line) mem(line, line == -1 ? "memory from new[] needs delete[], not delete" : "memory from new needs delete, not delete[]");
    if (damaged(b)) { snprintf(B, sizeof B, "the program wrote past the end of the %u bytes %s", b->size, from(b->line)); mem(line, B); }
    b->state = 2; memset(p, 0xDD, b->size);
}
void *cc_realloc(void *p, size_t n, int line) {
    if (!p) return cc_malloc(n, line); struct block *b = find(p);
    if (!b) mem(line, "realloc got an address that doesn't come from malloc"); if (b->state == 2) mem(line, "realloc got memory that was freed already");
    void *q = cc_malloc(n, line); if (q) { memcpy(q, p, n < b->size ? n : b->size); cc_free(p, line); } return q;
}
char *cc_strdup(const char *s, int line) { size_t n = strlen(s) + 1; char *p = cc_malloc(n, line); if (p) memcpy(p, s, n); return p; }
