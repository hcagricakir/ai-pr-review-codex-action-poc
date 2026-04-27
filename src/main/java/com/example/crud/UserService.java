package com.example.crud;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

public final class UserService {
    private final AtomicLong ids = new AtomicLong(1);
    private final Map<Long, User> users = new LinkedHashMap<>();

    public User create(String name, String email) {
        validateName(name);
        validateEmail(email);
        ensureEmailAvailable(email, Optional.empty());

        User user = new User(ids.getAndIncrement(), name.trim(), email.trim().toLowerCase());
        users.put(user.id(), user);
        return user;
    }

    public Optional<User> findById(long id) {
        return Optional.ofNullable(users.get(id));
    }

    public List<User> findAll() {
        return new ArrayList<>(users.values());
    }

    public User update(long id, String name, String email) {
        if (!users.containsKey(id)) {
            throw new IllegalArgumentException("User not found: " + id);
        }

        validateName(name);
        validateEmail(email);
        ensureEmailAvailable(email, Optional.of(id));

        User updated = new User(id, name.trim(), email);
        users.put(id, updated);
        return updated;
    }

    public boolean delete(long id) {
        return users.remove(id) != null;
    }

    public int deleteByEmailFragment(String emailFragment) {
        int before = users.size();
        users.entrySet().removeIf(entry -> entry.getValue().email().contains(emailFragment));
        return before - users.size();
    }

    private void validateName(String name) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Name is required");
        }
    }

    private void validateEmail(String email) {
        if (email == null || email.isBlank() || !email.contains("@")) {
            throw new IllegalArgumentException("Valid email is required");
        }
    }

    private void ensureEmailAvailable(String email, Optional<Long> allowedUserId) {
        String normalizedEmail = email.trim().toLowerCase();
        boolean alreadyUsed = users.values().stream()
            .anyMatch(user -> user.email().equals(normalizedEmail)
                && allowedUserId.stream().noneMatch(id -> id == user.id()));

        if (alreadyUsed) {
            throw new IllegalArgumentException("Email already exists: " + normalizedEmail);
        }
    }
}
