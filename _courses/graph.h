/* graph.h belongs to this course: a graph with the nodes 0 to n - 1, stored as an adjacency list. */
#pragma once
#define MAX_NODES 64

typedef struct {
    int n;                                /* how many nodes */
    int degree[MAX_NODES];                /* degree[a]: how many neighbours a has */
    int to[MAX_NODES][MAX_NODES];         /* to[a][k]: neighbour number k of a */
    int weight[MAX_NODES][MAX_NODES];     /* weight[a][k]: the weight of this edge */
} Graph;

/* One direction: a -> b */
static inline void arrow(Graph *g, int a, int b, int weight) {
    int k = g->degree[a]++;
    g->to[a][k] = b;
    g->weight[a][k] = weight;
}

/* Both directions: a - b */
static inline void edge(Graph *g, int a, int b, int weight) {
    arrow(g, a, b, weight);
    arrow(g, b, a, weight);
}
