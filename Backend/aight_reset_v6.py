"""Reset only application data belonging to the explicitly selected categories."""
from pathlib import Path
from typing import Literal
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter(prefix='/api/manage')
ROOT = Path(__file__).resolve().parents[1]

class ResetRequest(BaseModel):
    categories: list[Literal['review', 'rm']]


def _files(directory: Path, patterns):
    # Never follow links or leave this project's known data directories.
    if not directory.is_dir() or directory.is_symlink():
        return []
    if not directory.resolve().is_relative_to(ROOT.resolve()):
        return []
    for ancestor in directory.parents:
        if ancestor == ROOT:
            break
        if ancestor.is_symlink():
            return []
    return sorted({p for pattern in patterns for p in directory.glob(pattern)
                   if p.is_file() and not p.is_symlink() and p.parent == directory})


def targets(category):
    if category == 'review':
        # These two CSV locations are exactly the original /api/collected sources.
        return sorted(set(_files(ROOT / 'reviews', ('*.csv',))
                          + _files(ROOT / 'data', ('*.csv',))
                          + _files(ROOT / 'data' / 'review_results', ('*.json', '*.csv'))))
    if category == 'rm':
        rm = ROOT / 'data' / 'rm'
        return sorted(set(_files(rm, ('RM_*.csv', '*_raw.json'))
                          + _files(rm / 'analysis', ('*.csv', '*.json'))))
    return []


@router.post('/reset-data')
def reset_data(q: ResetRequest):
    if not q.categories:
        raise HTTPException(400, '초기화할 데이터를 선택하세요.')
    results = {}
    for category in dict.fromkeys(q.categories):
        deleted = 0
        errors = []
        for path in targets(category):
            try:
                path.unlink()
                deleted += 1
            except FileNotFoundError:
                pass
            except OSError:
                errors.append(str(path.relative_to(ROOT)))
        remaining = targets(category)
        results[category] = {'ok': not errors and not remaining, 'deleted': deleted,
                             'failed': errors, 'remaining': len(remaining)}
    return {'ok': all(x['ok'] for x in results.values()), 'results': results}
