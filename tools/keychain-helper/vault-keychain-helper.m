#import <Foundation/Foundation.h>
#include <CoreFoundation/CoreFoundation.h>
#include <dispatch/dispatch.h>
#include <LocalAuthentication/LocalAuthentication.h>
#include <Security/Security.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static const char *SESSION_SERVICE = "vault.session";
static const char *BIOMETRIC_SERVICE = "vault.biometric";
static const char *LEGACY_MASTER_SERVICE = "vault.master";

static int fail(const char *message) {
    fprintf(stderr, "vault-keychain-helper: %s\n", message);
    return 1;
}

static int is_biometric_service(const char *service) {
    return strcmp(service, BIOMETRIC_SERVICE) == 0;
}

static int is_known_service(const char *service) {
    return strcmp(service, SESSION_SERVICE) == 0 || is_biometric_service(service) ||
           strcmp(service, LEGACY_MASTER_SERVICE) == 0;
}

static SecKeychainRef open_keychain(void) {
    const char *path = getenv("VAULT_KEYCHAIN_PATH");
    if (path == NULL || path[0] == '\0') return NULL;
    SecKeychainRef keychain = NULL;
    OSStatus status = SecKeychainOpen(path, &keychain);
    if (status != errSecSuccess) return NULL;
    return keychain;
}

static int read_stdin_secret(unsigned char **out, size_t *out_len) {
    size_t cap = 4096;
    size_t len = 0;
    unsigned char *buf = malloc(cap);
    if (buf == NULL) return 0;
    for (;;) {
        if (len == cap) {
            cap *= 2;
            if (cap > 1024 * 1024) { free(buf); return 0; }
            unsigned char *next = realloc(buf, cap);
            if (next == NULL) { free(buf); return 0; }
            buf = next;
        }
        size_t n = fread(buf + len, 1, cap - len, stdin);
        len += n;
        if (n == 0) break;
    }
    if (ferror(stdin)) { free(buf); return 0; }
    *out = buf;
    *out_len = len;
    return 1;
}

static int command_put(const char *service, const char *account) {
    unsigned char *secret = NULL;
    size_t secret_len = 0;
    if (!read_stdin_secret(&secret, &secret_len)) return fail("could not read secret from stdin");
    SecKeychainRef keychain = open_keychain();
    SecKeychainItemRef item = NULL;
    OSStatus status = SecKeychainFindGenericPassword(
        keychain, (UInt32)strlen(service), service, (UInt32)strlen(account), account,
        NULL, NULL, &item);
    if (status == errSecSuccess && item != NULL) {
        status = SecKeychainItemModifyContent(item, NULL, (UInt32)secret_len, secret);
        CFRelease(item);
    } else {
        status = SecKeychainAddGenericPassword(
            keychain, (UInt32)strlen(service), service, (UInt32)strlen(account), account,
            (UInt32)secret_len, secret, &item);
        if (item != NULL) CFRelease(item);
    }
    if (keychain != NULL) CFRelease(keychain);
    memset(secret, 0, secret_len);
    free(secret);
    if (status != errSecSuccess) return fail("keychain put failed");
    return 0;
}

static int command_get(const char *service, const char *account, int biometric, const char *reason) {
    if (biometric) {
        if (!is_biometric_service(service)) return fail("biometric read requires biometric service");
        LAContext *context = [[LAContext alloc] init];
        if (context == nil) return fail("local authentication unavailable");
        NSError *error = nil;
        if (![context canEvaluatePolicy:LAPolicyDeviceOwnerAuthenticationWithBiometrics error:&error]) {
            return fail("biometrics unavailable");
        }
        dispatch_semaphore_t semaphore = dispatch_semaphore_create(0);
        __block BOOL ok = NO;
        [context evaluatePolicy:LAPolicyDeviceOwnerAuthenticationWithBiometrics localizedReason:[NSString stringWithUTF8String:reason] reply:^(BOOL success, NSError *authError) {
            (void)authError;
            ok = success;
            dispatch_semaphore_signal(semaphore);
        }];
        if (dispatch_semaphore_wait(semaphore, dispatch_time(DISPATCH_TIME_NOW, 60ULL * NSEC_PER_SEC)) != 0) {
            return fail("biometric prompt timed out");
        }
        if (!ok) return fail("biometric check failed");
    } else if (is_biometric_service(service)) {
        return fail("use biometric read for biometric service");
    }
    SecKeychainRef keychain = open_keychain();
    UInt32 length = 0;
    void *data = NULL;
    OSStatus status = SecKeychainFindGenericPassword(
        keychain, (UInt32)strlen(service), service, (UInt32)strlen(account), account,
        &length, &data, NULL);
    if (keychain != NULL) CFRelease(keychain);
    if (status != errSecSuccess) return fail("keychain item not found or denied");
    if (length > 0) {
        size_t written = fwrite(data, 1, length, stdout);
        if (written != length) { SecKeychainItemFreeContent(NULL, data); return fail("could not write output"); }
    }
    SecKeychainItemFreeContent(NULL, data);
    return 0;
}

static int command_delete(const char *service, const char *account) {
    SecKeychainRef keychain = open_keychain();
    SecKeychainItemRef item = NULL;
    OSStatus status = SecKeychainFindGenericPassword(
        keychain, (UInt32)strlen(service), service, (UInt32)strlen(account), account,
        NULL, NULL, &item);
    if (status == errSecSuccess && item != NULL) {
        status = SecKeychainItemDelete(item);
        CFRelease(item);
    } else if (status == errSecItemNotFound) {
        status = errSecSuccess;
    }
    if (keychain != NULL) CFRelease(keychain);
    if (status != errSecSuccess) return fail("keychain delete failed");
    return 0;
}

static int command_exists(const char *service, const char *account) {
    SecKeychainRef keychain = open_keychain();
    UInt32 length = 0;
    void *data = NULL;
    OSStatus status = SecKeychainFindGenericPassword(
        keychain, (UInt32)strlen(service), service, (UInt32)strlen(account), account,
        &length, &data, NULL);
    if (data != NULL) SecKeychainItemFreeContent(NULL, data);
    if (keychain != NULL) CFRelease(keychain);
    return status == errSecSuccess ? 0 : 2;
}

int main(int argc, char **argv) {
    @autoreleasepool {
        if (argc < 4) return fail("usage: helper put|get|get-biometric|delete|exists <service> <account> [reason]");
        const char *command = argv[1];
        const char *service = argv[2];
        const char *account = argv[3];
        if (!is_known_service(service)) return fail("unsupported keychain service");
        if (strcmp(command, "put") == 0) return command_put(service, account);
        if (strcmp(command, "get") == 0) return command_get(service, account, 0, "");
        if (strcmp(command, "get-biometric") == 0) {
            const char *reason = argc >= 5 ? argv[4] : "Unlock Vault";
            return command_get(service, account, 1, reason);
        }
        if (strcmp(command, "delete") == 0) return command_delete(service, account);
        if (strcmp(command, "exists") == 0) return command_exists(service, account);
        return fail("unknown helper command");
    }
}
