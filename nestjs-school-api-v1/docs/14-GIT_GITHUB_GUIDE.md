# Git & GitHub Operations Guide

## 🚀 Quick Reference

### First Time Setup (Already Done)

```bash
# Add remote origin (already configured)
git remote add origin https://github.com/AhmedAbdelal57/nestjs-school-api-v1.git

# Push existing code
git push -u origin main
```

## 📥 Pulling Changes from GitHub

### Pull Latest Changes

```bash
# Pull and merge changes from remote repository
git pull origin main

# Alternative: fetch first, then merge
git fetch origin
git merge origin/main
```

### Pull Specific Branch

```bash
# Pull changes from a specific branch
git pull origin feature-branch

# Switch to branch and pull
git checkout feature-branch
git pull origin feature-branch
```

## 📤 Pushing Changes to GitHub

### Push New Changes

```bash
# Stage all changes
git add .

# Commit with message
git commit -m "Your descriptive commit message"

# Push to GitHub
git push origin main
```

### Push to Specific Branch

```bash
# Push to a specific branch
git push origin feature-branch

# Push new branch to remote
git push -u origin feature-branch
```

## 🌿 Working with Branches

### Create and Switch to New Branch

```bash
# Create and switch to new branch
git checkout -b feature/new-feature

# Push new branch to GitHub
git push -u origin feature/new-feature
```

### Switch Between Branches

```bash
# List all branches
git branch -a

# Switch to existing branch
git checkout feature-branch

# Switch back to main
git checkout main
```

## 🔄 Syncing with Remote

### Update Local Repository

```bash
# Fetch all remote changes (doesn't merge)
git fetch origin

# See what branches are available
git branch -r

# Merge remote changes into current branch
git merge origin/main
```

### Force Push (Use with Caution!)

```bash
# Force push (overwrites remote history)
git push origin main --force

# Force push with lease (safer)
git push origin main --force-with-lease
```

## 🏷️ Working with Tags

### Create and Push Tags

```bash
# Create a new tag
git tag v1.0.0

# Push tag to GitHub
git push origin v1.0.0

# Push all tags
git push origin --tags
```

## 📊 Checking Status and History

### Check Repository Status

```bash
# Show current status
git status

# Show commit history
git log --oneline

# Show detailed history
git log

# Show changes in last commit
git show HEAD
```

### Compare Changes

```bash
# See differences between working directory and staging
git diff

# See differences between staging and last commit
git diff --staged

# Compare with remote branch
git diff origin/main
```

## 🔧 Troubleshooting Common Issues

### Authentication Issues

```bash
# Check remote URL
git remote -v

# Update remote URL if needed
git remote set-url origin https://github.com/YourUsername/YourRepo.git
```

### Merge Conflicts

```bash
# If you get merge conflicts, Git will mark them in files
# Edit the conflicted files to resolve conflicts
# Then stage the resolved files
git add resolved-file.js

# Complete the merge
git commit
```

### Undo Changes

```bash
# Discard changes in working directory
git checkout -- filename

# Unstage files but keep changes
git reset HEAD filename

# Undo last commit (keeps changes)
git reset --soft HEAD~1

# Undo last commit (removes changes)
git reset --hard HEAD~1
```

## 🌐 Remote Repository Management

### Add Additional Remotes

```bash
# Add a second remote (e.g., for upstream)
git remote add upstream https://github.com/OriginalOwner/OriginalRepo.git

# Fetch from upstream
git fetch upstream

# Merge upstream changes
git merge upstream/main
```

### Remove Remote

```bash
# Remove a remote
git remote remove remote-name

# Rename remote
git remote rename old-name new-name
```

## 📋 Best Practices

### Commit Messages

```bash
# Good commit messages
git commit -m "feat: add user authentication"
git commit -m "fix: resolve login validation bug"
git commit -m "docs: update API documentation"
git commit -m "refactor: optimize database queries"
```

### Workflow Recommendations

1. **Pull before push**: Always `git pull` before starting work
2. **Small commits**: Make frequent, small commits with clear messages
3. **Branch workflow**: Use feature branches for new development
4. **Review changes**: Use `git diff` before committing
5. **Backup remote**: Push regularly to avoid losing work

### Daily Workflow Example

```bash
# Start your day
git pull origin main

# Work on feature
git checkout -b feature/new-functionality
# ... make changes ...

# Commit and push
git add .
git commit -m "feat: implement new functionality"
git push origin feature/new-functionality

# Create pull request on GitHub
```

## 🔒 Security Notes

- Never commit sensitive data (passwords, API keys, .env files)
- Use `.gitignore` to exclude sensitive files
- Consider using SSH keys instead of HTTPS for authentication
- Regularly rotate access tokens if using personal access tokens

## 📞 Getting Help

```bash
# Get help for any git command
git help command-name

# Search git help
git help -a | grep search-term

# View git configuration
git config --list
```

## 🔗 Useful Links

- [GitHub Git Cheat Sheet](https://education.github.com/git-cheat-sheet-education.pdf)
- [Git Documentation](https://git-scm.com/doc)
- [GitHub Guides](https://guides.github.com/)
- [Interactive Git Tutorial](https://learngitbranching.js.org/)
