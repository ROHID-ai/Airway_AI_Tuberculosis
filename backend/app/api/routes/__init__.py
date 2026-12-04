"""One module per endpoint group.

Endpoints are plain "def" functions on purpose: model inference and file access
block, so FastAPI runs them in its thread pool.
"""
