package com.example.crud;

import java.util.List;

public final class UserServiceTest {
    private UserServiceTest() {
    }

    public static void main(String[] args) {
        createsAndListsUsers();
        updatesUsers();
        deletesUsers();
        validatesRequiredFields();
        rejectsDuplicateEmails();
        System.out.println("All tests passed");
    }

    private static void createsAndListsUsers() {
        UserService service = new UserService();

        User user = service.create("Ada Lovelace", "ADA@EXAMPLE.COM");
        List<User> users = service.findAll();

        require(user.id() == 1, "first generated id should be 1");
        require("ada@example.com".equals(user.email()), "email should be normalized");
        require(users.size() == 1, "created user should be listed");
        require(users.getFirst().equals(user), "listed user should match created user");
    }

    private static void updatesUsers() {
        UserService service = new UserService();
        User user = service.create("Ada Lovelace", "ada@example.com");

        User updated = service.update(user.id(), "Ada Byron", "ada.byron@example.com");

        require("Ada Byron".equals(updated.name()), "name should be updated");
        require(service.findById(user.id()).orElseThrow().equals(updated), "find by id should return update");
    }

    private static void deletesUsers() {
        UserService service = new UserService();
        User user = service.create("Grace Hopper", "grace@example.com");

        require(service.delete(user.id()), "existing user should be deleted");
        require(service.findAll().isEmpty(), "deleted user should not be listed");
        require(!service.delete(user.id()), "deleting a missing user should return false");
    }

    private static void validatesRequiredFields() {
        UserService service = new UserService();

        requireThrows(() -> service.create("", "ada@example.com"), "blank name should fail");
        requireThrows(() -> service.create("Ada Lovelace", "not-an-email"), "invalid email should fail");
        requireThrows(() -> service.update(99, "Ada Lovelace", "ada@example.com"), "missing user should fail");
    }

    private static void rejectsDuplicateEmails() {
        UserService service = new UserService();
        User user = service.create("Ada Lovelace", "ada@example.com");
        service.create("Grace Hopper", "grace@example.com");

        requireThrows(
            () -> service.update(user.id(), "Ada Lovelace", "GRACE@example.com"),
            "duplicate email on update should fail"
        );
        requireThrows(
            () -> service.create("Katherine Johnson", "ADA@example.com"),
            "duplicate email on create should fail"
        );
    }

    private static void require(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError(message);
        }
    }

    private static void requireThrows(Runnable action, String message) {
        try {
            action.run();
        } catch (IllegalArgumentException expected) {
            return;
        }
        throw new AssertionError(message);
    }
}
