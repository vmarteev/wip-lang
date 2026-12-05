/* A header's own declarations, told from those of the headers it includes:
   by the file each is in, as the system names it, so the system's header
   of the same name is not this one; and a declaration a macro names by
   where the macro is used, not where it is defined, so one in another
   header after this header's own is that header's, and one here after
   another header's is this header's. */
#ifndef WIP_OWN_TYPES_H
#define WIP_OWN_TYPES_H

int own_before(void);

#include <sys/types.h>
#include "declare.h"
int own_between(void);
#include "theirs.h"

DECLARE(own_declared)
int own_after(void);

#endif
