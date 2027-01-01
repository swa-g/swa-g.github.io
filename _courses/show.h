/* show.h belongs to this course. It turns an array into a text, for printing and for the tests. */
#pragma once
#include <stdio.h>

/* show(a, 3) gives a text such as "[4, 8, 15]" */
static inline const char *show(const int *a, int n) {
    static char texts[8][3000];
    static int which;
    char *text = texts[which = (which + 1) % 8];
    int at = sprintf(text, "[");
    for (int i = 0; i < n && at < 2900; i++) at += sprintf(text + at, i ? ", %d" : "%d", a[i]);
    sprintf(text + at, "]");
    return text;
}
