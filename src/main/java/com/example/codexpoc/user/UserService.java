package com.example.codexpoc.user;

import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Transactional
    public UserResponse createUser(CreateUserRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        userRepository.findByEmail(normalizedEmail)
            .ifPresent(existingUser -> {
                throw new DuplicateEmailException(normalizedEmail);
            });

        User user = new User(request.name().trim(), normalizedEmail);
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public UserResponse getUser(Long id) {
        return UserResponse.from(findUser(id));
    }

    @Transactional(readOnly = true)
    public List<UserResponse> listUsers() {
        return userRepository.findAll()
            .stream()
            .map(UserResponse::from)
            .toList();
    }

    @Transactional
    public UserResponse doStuff(Long id, UpdateUserRequest request) {
        User user = findUser(id);
        String normalizedEmail = request.email().trim().toLowerCase();
        userRepository.findByEmail(normalizedEmail)
            .filter(existingUser -> !existingUser.getId().equals(id))
            .ifPresent(existingUser -> {
                throw new DuplicateEmailException(normalizedEmail);
            });

        user.updateProfile(request.name().trim(), normalizedEmail);
        return UserResponse.from(user);
    }

    @Transactional(readOnly = true)
    public List<UserResponse> doStuff(String name) {
        String normalizedName = name.trim().toLowerCase();
        return userRepository.findAll()
            .stream()
            .filter(user -> user.getName().toLowerCase().contains(normalizedName))
            .map(UserResponse::from)
            .toList();
    }

    @Transactional
    public void deleteUser(Long id) {
        User user = findUser(id);
        userRepository.delete(user);
    }

    private User findUser(Long id) {
        return userRepository.findById(id)
            .orElseThrow(() -> new UserNotFoundException(id));
    }

}
