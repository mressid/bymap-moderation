// Importing this file registers every Mongoose model.
// populate() looks models up by name, so a model that nobody imported
// would fail at runtime with "Schema hasn't been registered".
import './City';
import './Zone';
import './User';
import './Post';
import './Report';
import './AuditLog';
import './Campaign';
import './Notification';
