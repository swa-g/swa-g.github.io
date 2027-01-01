/* Included by cc-worker.js in C programs that use <stdlib.h> or <string.h>: malloc and free with the line number, for the memory check. */
#pragma once
#include <stddef.h>
#include <stdlib.h>
#include <string.h>
void *cc_malloc(size_t, int); void *cc_calloc(size_t, size_t, int); void *cc_realloc(void *, size_t, int); void cc_free(void *, int); char *cc_strdup(const char *, int);
#define malloc(n) cc_malloc(n, __LINE__)
#define calloc(n, s) cc_calloc(n, s, __LINE__)
#define realloc(p, n) cc_realloc(p, n, __LINE__)
#define free(p) cc_free(p, __LINE__)
#define strdup(s) cc_strdup(s, __LINE__)
