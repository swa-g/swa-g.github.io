/* heap.h belongs to this course: the min-heap that you build yourself in Data Structures, ready to use.
   Start with:  Heap h = {0};   The entry with the smallest key comes out first. */
#pragma once
#define HEAP_MAX 4000

typedef struct { long long key; int value; } Item;
typedef struct { Item item[HEAP_MAX]; int n; } Heap;

static inline void push(Heap *h, long long key, int value) {
    int k = h->n++;
    while (k > 0 && h->item[(k - 1) / 2].key > key) {
        h->item[k] = h->item[(k - 1) / 2];
        k = (k - 1) / 2;
    }
    h->item[k] = (Item){key, value};
}

static inline Item pop(Heap *h) {
    Item top = h->item[0], last = h->item[--h->n];
    int k = 0;
    while (2 * k + 1 < h->n) {
        int c = 2 * k + 1;
        if (c + 1 < h->n && h->item[c + 1].key < h->item[c].key) c++;
        if (last.key <= h->item[c].key) break;
        h->item[k] = h->item[c];
        k = c;
    }
    h->item[k] = last;
    return top;
}
