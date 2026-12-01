import net from 'node:net';

/**
 * Node races IPv6 and IPv4 ("happy eyeballs") but gives each address only 250 ms
 * before aborting it. On slow links, or networks that return IPv6 addresses
 * without routing them (Docker Desktop, some ISPs), every attempt is aborted and
 * upstream requests fail with ETIMEDOUT. Give each attempt more time.
 *
 * Imported for its side effect by the process entry points.
 */
net.setDefaultAutoSelectFamilyAttemptTimeout(2_000);
