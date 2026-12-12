class OperationError(Exception):
    """A problem the user can fix (bad image, wrong password...). The message is safe to show to them."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
