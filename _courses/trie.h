/* trie.h belongs to this course: a trie for words of the small letters a to z. */
#pragma once
#include <stdbool.h>
#include <stdlib.h>

typedef struct node {
    struct node *next[26];        /* one arrow for each letter */
    bool word;                    /* a word ends here */
} Node;

static inline Node *new_node(void) {
    Node *n = calloc(1, sizeof *n);
    if (n == NULL) exit(1);
    return n;
}

static inline void insert(Node *t, const char *word) {
    for (; *word != '\0'; word++) {
        Node **to = &t->next[*word - 'a'];
        if (*to == NULL) *to = new_node();
        t = *to;
    }
    t->word = true;
}
