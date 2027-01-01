/* A small hash table from int to int. Start with: Map m = {0};  (room for 4000 keys) */
#pragma once
#include <stdbool.h>
#define MAP_SIZE 8192
typedef struct { int key[MAP_SIZE], value[MAP_SIZE]; bool used[MAP_SIZE]; } Map;
static inline int map_place(const Map *m, int key) {
    int i = (int)((unsigned)key * 2654435769u >> 19);
    while (m->used[i] && m->key[i] != key) i = (i + 1) % MAP_SIZE;
    return i;
}
/* Is the key there? */
static inline bool map_has(const Map *m, int key) { return m->used[map_place(m, key)]; }
/* Its value, or 0 */
static inline int map_get(const Map *m, int key) { return m->value[map_place(m, key)]; }
/* Store a value */
static inline void map_set(Map *m, int key, int value) { int i = map_place(m, key); m->used[i] = true; m->key[i] = key; m->value[i] = value; }
