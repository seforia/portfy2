"""
BISTMind AI - Logging & Monitoring
===================================
Centralized logging configuration for the entire application.
"""

import logging
import logging.handlers
import json
from datetime import datetime
from pathlib import Path


class JSONFormatter(logging.Formatter):
    """JSON formatter for structured logging."""
    
    def format(self, record: logging.LogRecord) -> str:
        """Format log record as JSON."""
        log_data = {
            'timestamp': datetime.fromtimestamp(record.created).isoformat(),
            'level': record.levelname,
            'logger': record.name,
            'message': record.getMessage(),
            'module': record.module,
            'function': record.funcName,
            'line': record.lineno,
        }
        
        if record.exc_info:
            log_data['exception'] = self.formatException(record.exc_info)
        
        if hasattr(record, 'user_context'):
            log_data['context'] = record.user_context
        
        return json.dumps(log_data, ensure_ascii=False)


def setup_logging(log_dir: str = 'backend/logs') -> None:
    """Configure application-wide logging."""
    
    log_path = Path(log_dir)
    log_path.mkdir(parents=True, exist_ok=True)
    
    # Root logger
    root_logger = logging.getLogger()
    root_logger.setLevel(logging.DEBUG)
    
    # Remove existing handlers
    root_logger.handlers.clear()
    
    # Console handler (INFO level)
    console_handler = logging.StreamHandler()
    console_handler.setLevel(logging.INFO)
    console_formatter = logging.Formatter(
        '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )
    console_handler.setFormatter(console_formatter)
    root_logger.addHandler(console_handler)
    
    # File handler (DEBUG level, JSON format)
    file_handler = logging.handlers.RotatingFileHandler(
        log_path / 'app.log',
        maxBytes=10 * 1024 * 1024,  # 10 MB
        backupCount=5,
    )
    file_handler.setLevel(logging.DEBUG)
    file_formatter = JSONFormatter()
    file_handler.setFormatter(file_formatter)
    root_logger.addHandler(file_handler)
    
    # Coach-specific handler
    coach_handler = logging.handlers.RotatingFileHandler(
        log_path / 'coach.log',
        maxBytes=5 * 1024 * 1024,  # 5 MB
        backupCount=3,
    )
    coach_handler.setLevel(logging.DEBUG)
    coach_handler.setFormatter(file_formatter)
    
    coach_logger = logging.getLogger('coach')
    coach_logger.addHandler(coach_handler)
    
    # Error handler
    error_handler = logging.handlers.RotatingFileHandler(
        log_path / 'error.log',
        maxBytes=5 * 1024 * 1024,
        backupCount=3,
    )
    error_handler.setLevel(logging.ERROR)
    error_handler.setFormatter(file_formatter)
    root_logger.addHandler(error_handler)
    
    # Suppress noisy loggers
    logging.getLogger('urllib3').setLevel(logging.WARNING)
    logging.getLogger('google').setLevel(logging.WARNING)
    logging.getLogger('firebase').setLevel(logging.WARNING)
    
    root_logger.info('Logging system initialized')


def get_logger(name: str) -> logging.Logger:
    """Get a logger instance."""
    return logging.getLogger(name)
