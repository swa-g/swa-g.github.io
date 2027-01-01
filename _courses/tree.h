/* tree.h belongs to this course: the node of a binary tree, and helpers for the tests. */
#pragma once
#include <stdio.h>
#include <stdlib.h>

typedef struct node { int value; struct node *left, *right; } Node;

/* A new node on the heap */
static inline Node *node(int value, Node *left, Node *right) {
    Node *n = malloc(sizeof *n);
    if (n == NULL) exit(1);
    *n = (Node){value, left, right};
    return n;
}

static inline Node *leaf(int value) { return node(value, NULL, NULL); }

static inline void free_tree(Node *n) {
    if (n == NULL) return;
    free_tree(n->left);
    free_tree(n->right);
    free(n);
}

static inline int tree_write(const Node *n, char *s) {
    if (n == NULL) return sprintf(s, "-");
    int at = sprintf(s, "(");
    at += tree_write(n->left, s + at);
    at += sprintf(s + at, " %d ", n->value);
    at += tree_write(n->right, s + at);
    return at + sprintf(s + at, ")");
}

/* The whole tree as a text: (left value right), and - for nothing */
static inline const char *tree_text(const Node *n) {
    static char texts[4][3000];
    static int which;
    char *s = texts[which = (which + 1) % 4];
    tree_write(n, s);
    return s;
}
