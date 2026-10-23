"""Run once with a MongoDB maintenance user, not the runtime API user."""
from app import submissions_collection


def create_indexes(collection):
    for field in ('attendeesStatus', 'guestStatus', 'department'):
        collection.create_index([('status', 1), (field, 1)])


if __name__ == '__main__':
    if submissions_collection is None:
        raise SystemExit('MONGODB_URI is required')
    create_indexes(submissions_collection)
    print('Submission indexes are ready')
