package com.example.crud;

import java.util.List;

public final class App {
    private App() {
    }

    public static void main(String[] args) {
        UserService users = new UserService();

        User ada = users.create("Ada Lovelace", "ada@example.com");
        User grace = users.create("Grace Hopper", "grace@example.com");
        users.update(ada.id(), "Ada Byron", "ada.byron@example.com");
        users.delete(grace.id());

        List<User> currentUsers = users.findAll();
        System.out.println("Current users:");
        currentUsers.forEach(user -> System.out.printf(
            "- %d %s <%s>%n",
            user.id(),
            user.name(),
            user.email()
        ));
    }
}
